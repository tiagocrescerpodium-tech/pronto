import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

serve(async (req) => {
  // Responde OPTIONS para CORS
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
      },
    })
  }

  try {
    // Lê o body com segurança — sem quebrar se vier vazio
    let body: any = {}
    try {
      const text = await req.text()
      if (text && text.length > 2) {
        body = JSON.parse(text)
      }
    } catch (_) {
      // body vazio — retorna ok (simulação do MP)
      return new Response(JSON.stringify({ ok: true }), { status: 200 })
    }

    const { type, data } = body

    // Se não for pagamento retorna ok
    if (!type || type !== "payment" || !data?.id) {
      return new Response(JSON.stringify({ ok: true }), { status: 200 })
    }

    const paymentId = data.id

    // Consulta o pagamento no Mercado Pago
    const mpResponse = await fetch(
      `https://api.mercadopago.com/v1/payments/${paymentId}`,
      {
        headers: {
          Authorization: `Bearer ${Deno.env.get("MP_ACCESS_TOKEN")}`,
        },
      }
    )

    const payment = await mpResponse.json()
    const bookingId = payment.external_reference

    if (!bookingId) {
      return new Response(JSON.stringify({ ok: true }), { status: 200 })
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    )

    if (payment.status === "approved") {
      await supabase
        .from("bookings")
        .update({ payment_status: "held", status: "accepted" })
        .eq("id", bookingId)

      await supabase
        .from("payments")
        .update({
          status: "paid",
          paid_at: new Date().toISOString(),
          mp_payment_id: String(paymentId),
        })
        .eq("booking_id", bookingId)

      console.log(`✅ Aprovado: ${bookingId}`)

    } else if (payment.status === "rejected" || payment.status === "cancelled") {
      await supabase
        .from("bookings")
        .update({ status: "cancelled", payment_status: "refunded" })
        .eq("id", bookingId)

      console.log(`❌ Recusado: ${bookingId}`)
    }

    return new Response(JSON.stringify({ ok: true }), { status: 200 })

  } catch (error) {
    console.error("Erro:", error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 200 } // retorna 200 mesmo com erro para o MP não retentar
    )
  }
})