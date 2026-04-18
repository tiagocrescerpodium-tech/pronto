import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { MercadoPagoConfig, Preference, Payment, Customer, CustomerCard } from "mercadopago";
import admin from "firebase-admin";
import { createClient } from '@supabase/supabase-js';

dotenv.config();

// Initialize Firebase Admin (uses default credentials in Cloud Run)
if (!admin.apps.length) {
  admin.initializeApp();
}
const db = admin.firestore();

// Initialize Supabase Admin/Service Client
const supabase = createClient(
  process.env.VITE_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''
);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const mpClient = new MercadoPagoConfig({ 
  accessToken: process.env.MP_ACCESS_TOKEN || "TEST-0000000000000000-000000-000000000000000000000" // Placeholder
});

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", service: "PRONTO API" });
  });

  // Mercado Pago: Create Preference
  app.post("/api/mercadopago/create-preference", async (req, res) => {
    const { title, price, serviceId } = req.body;
    
    try {
      const preference = new Preference(mpClient);
      const result = await preference.create({
        body: {
          items: [
            {
              id: serviceId,
              title: title,
              unit_price: Number(price),
              quantity: 1,
              currency_id: "BRL"
            }
          ],
          back_urls: {
            success: `${process.env.APP_URL}/profile`,
            failure: `${process.env.APP_URL}/profile`,
            pending: `${process.env.APP_URL}/profile`
          },
          auto_return: "approved",
          notification_url: `${process.env.APP_URL}/api/mercadopago/webhook`,
          external_reference: serviceId
        }
      });

      res.json({ id: result.id, init_point: result.init_point });
    } catch (error) {
      console.error("Mercado Pago Preference Error:", error);
      res.status(500).json({ error: "Erro ao criar preferência de pagamento" });
    }
  });

  // Mercado Pago: Webhook
  app.post("/api/mercadopago/webhook", async (req, res) => {
    const { action, data } = req.body;
    console.log("Mercado Pago Webhook:", req.body);

    if (action === "payment.created" || req.query.type === "payment") {
      const paymentId = data?.id || req.query["data.id"];
      
      try {
        const payment = new Payment(mpClient);
        const paymentInfo = await payment.get({ id: paymentId });
        const serviceId = paymentInfo.external_reference;

        if (paymentInfo.status === "approved" && serviceId) {
          // Logic for Marketplace Services
          const serviceRef = db.collection("services").doc(serviceId);
          const serviceSnap = await serviceRef.get();
          const serviceData = serviceSnap.data();

          if (serviceData) {
            await serviceRef.update({
              status: "paid", // Transition from pending_payment to paid
              paymentStatus: "paid",
              paymentId: paymentId,
              paidAt: admin.firestore.FieldValue.serverTimestamp(),
              updatedAt: admin.firestore.FieldValue.serverTimestamp()
            });

            // Update Professional's Locked Balance (Escrow)
            const profRef = db.collection("users").doc(serviceData.professionalId);
            const profSnap = await profRef.get();
            if (profSnap.exists) {
              const currentLocked = profSnap.data()?.lockedBalance || 0;
              await profRef.update({
                lockedBalance: currentLocked + Number(serviceData.price)
              });
              console.log(`Updated professional ${serviceData.professionalId} locked balance (+${serviceData.price})`);
            }
          }
          console.log(`Service ${serviceId} marked as PAID via Mercado Pago.`);
        }
      } catch (error) {
        console.error("Webhook processing error:", error);
      }
    }

    res.sendStatus(200);
  });

  // Stripe Mockup Endpoint (Escrow Simulation)
  app.post("/api/create-escrow", async (req, res) => {
    const { amount, serviceId } = req.body;
    // In a real app, you'd use stripe.checkout.sessions.create here
    console.log(`Creating escrow for service ${serviceId} with amount ${amount}`);
    res.json({ success: true, escrowId: "esc_12345", url: "#mock-payment" });
  });

  // Mercado Pago: Save Card
  app.post("/api/mercadopago/save-card", async (req, res) => {
    const { token, email, userId } = req.body;
    try {
      const customerClient = new Customer(mpClient);
      const cardClient = new CustomerCard(mpClient);

      // 1. Find or Create Customer
      const search = await customerClient.search();
      const results = (search as any).results || [];
      const existingCustomer = results.find((c: any) => c.email === email);
      let customerId;

      if (existingCustomer) {
        customerId = existingCustomer.id;
      } else {
        const customer = await customerClient.create({ body: { email: email } });
        customerId = customer.id;
      }

      // 2. Save Card to Customer
      const card = await cardClient.create({ 
        customerId: customerId!,
        body: { token: token } 
      });

      // 3. Save reference in Firestore (only metadata, never sensitive info)
      await db.collection("users").doc(userId).collection("cards").add({
        mpCardId: card.id,
        lastFour: card.last_four_digits,
        issuer: card.issuer?.name,
        paymentMethodId: card.payment_method?.id,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });

      res.json({ success: true, cardId: card.id });
    } catch (error) {
      console.error("Mercado Pago Save Card Error:", error);
      res.status(500).json({ error: "Erro ao salvar cartão" });
    }
  });

  // Support Ticket
  app.post("/api/support/ticket", async (req, res) => {
    const { userId, serviceId, subject, message } = req.body;
    try {
      const ticketRef = await db.collection("support_tickets").add({
        userId,
        serviceId,
        subject,
        message,
        status: "open",
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });
      res.json({ success: true, ticketId: ticketRef.id });
    } catch (error) {
      console.error("Support Ticket Error:", error);
      res.status(500).json({ error: "Erro ao criar ticket de suporte" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
