import { useState } from "react";
// Adjust this import path to point to your Supabase client in src/lib/
import { supabase } from "../../lib/supabase"; 

export default function TicketCheckout({ ticketType = "Regular", price = 1500 }) {
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [reference, setReference] = useState("");

  const handlePayment = async (e) => {
    e.preventDefault();
    setLoading(true);
    setStatusMessage("Sending M-Pesa prompt to your phone...");

    // 1. Format phone number to 2547XXXXXXXX
    let formattedPhone = phone.trim().replace(/\s+/g, "");
    if (formattedPhone.startsWith("0")) {
      formattedPhone = "254" + formattedPhone.slice(1);
    } else if (formattedPhone.startsWith("+")) {
      formattedPhone = formattedPhone.slice(1);
    }

    // 2. Generate a unique external reference for this order
    const orderRef = `GALA-${Date.now()}`;
    setReference(orderRef);

    try {
      // 3. Optional: Save pending order in Supabase first
      // (Adjust table/columns to match your schema.sql)
      /*
      const { error: dbError } = await supabase.from("orders").insert({
        reference: orderRef,
        phone: formattedPhone,
        ticket_type: ticketType,
        amount: price,
        status: "pending",
      });
      if (dbError) throw dbError;
      */

      // 4. Call YOUR Vercel API route (not PayHero directly!)
      const res = await fetch("/api/pay/initiate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: formattedPhone,
          amount: price,
          reference: orderRef,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || data.message || "Failed to initiate payment");
      }

      setStatusMessage(
        "Prompt sent! Please enter your M-Pesa PIN on your phone to complete the purchase."
      );
    } catch (err) {
      console.error(err);
      setStatusMessage(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-md mx-auto bg-white rounded shadow">
      <h2 className="text-xl font-bold">Buy {ticketType} Ticket</h2>
      <p className="text-gray-600 mb-4">Price: KES {price}</p>

      <form onSubmit={handlePayment} className="space-y-4">
        <div>
          <label className="block text-sm font-medium">M-Pesa Phone Number</label>
          <input
            type="tel"
            placeholder="07XXXXXXXX or 2547XXXXXXXX"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
            className="mt-1 w-full border p-2 rounded"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-green-700 text-white p-2 rounded disabled:opacity-50"
        >
          {loading ? "Processing..." : `Pay KES ${price} via M-Pesa`}
        </button>
      </form>

      {statusMessage && (
        <div className="mt-4 p-3 bg-gray-100 text-sm rounded">
          <p>{statusMessage}</p>
          {reference && <p className="text-xs text-gray-500 mt-1">Ref: {reference}</p>}
        </div>
      )}
    </div>
  );
}