import React, { useEffect, useState, useRef } from 'react';

// Utility helpers
const currency = (n) => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const nowDate = () => new Date().toISOString().slice(0, 10); // YYYY-MM-DD

export default function App() {
  // Rate master (per gram)
  const [rates, setRates] = useState(() => {
    const saved = localStorage.getItem('jpsk_rates');
    return saved ? JSON.parse(saved) : { gold18: 5500, silver: 70 };
  });

  // Inventory: items
  const [items, setItems] = useState(() => {
    const saved = localStorage.getItem('jpsk_items');
    return saved ? JSON.parse(saved) : [];
  });

  // Customers
  const [customers, setCustomers] = useState(() => {
    const saved = localStorage.getItem('jpsk_customers');
    return saved ? JSON.parse(saved) : [];
  });

  // Invoices
  const [invoices, setInvoices] = useState(() => {
    const saved = localStorage.getItem('jpsk_invoices');
    return saved ? JSON.parse(saved) : [];
  });

  // Form state for new invoice
  const [invoiceForm, setInvoiceForm] = useState({
    date: nowDate(),
    customerPhone: '',
    customerName: '',
    customerGST: '',
    items: [],
    invoiceNo: `JPSK-${(invoices.length + 1).toString().padStart(4, '0')}`,
    paymentReceived: 0,
    remarks: '',
    intraState: true,
  });

  const printRef = useRef();

  // Persist major data
  useEffect(() => localStorage.setItem('jpsk_rates', JSON.stringify(rates)), [rates]);
  useEffect(() => localStorage.setItem('jpsk_items', JSON.stringify(items)), [items]);
  useEffect(() => localStorage.setItem('jpsk_customers', JSON.stringify(customers)), [customers]);
  useEffect(() => localStorage.setItem('jpsk_invoices', JSON.stringify(invoices)), [invoices]);

  // --- Inventory management ---
  function addItemToInventory(item) {
    setItems((prev) => [...prev, { id: Date.now(), ...item }]);
  }

  // --- Customer management ---
  function saveCustomer(c) {
    setCustomers((prev) => {
      const idx = prev.findIndex((x) => x.phone === c.phone);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = c;
        return copy;
      }
      return [...prev, c];
    });
  }

  // --- Invoice utilities ---
  function addLineItem(line) {
    setInvoiceForm((prev) => ({
      ...prev,
      items: [...prev.items, { id: Date.now(), ...line }],
    }));
  }

  function removeLineItem(id) {
    setInvoiceForm((prev) => ({
      ...prev,
      items: prev.items.filter((it) => it.id !== id),
    }));
  }

  function computeTotals(inv = invoiceForm) {
    const subtotal = inv.items.reduce((s, it) => {
      const rate = Number(it.rate || 0);
      const w = Number(it.weight || 0);
      const amount = rate * w;
      return s + amount;
    }, 0);

    const gstPercent = 3.0;
    const gstAmount = (subtotal * gstPercent) / 100;
    const cgst = inv.intraState ? gstAmount / 2 : 0;
    const sgst = inv.intraState ? gstAmount / 2 : 0;
    const igst = inv.intraState ? 0 : gstAmount;
    const grandTotal = subtotal + gstAmount;
    const balanceLeft = grandTotal - Number(inv.paymentReceived || 0);

    return { subtotal, gstPercent, gstAmount, cgst, sgst, igst, grandTotal, balanceLeft };
  }

  const totals = computeTotals();

  // --- Save invoice ---
  function saveInvoice() {
    const inv = { ...invoiceForm, id: Date.now(), totals: computeTotals(invoiceForm) };
    setInvoices((prev) => [inv, ...prev]);

    // save customer automatically
    if (invoiceForm.customerPhone) {
      saveCustomer({
        name: invoiceForm.customerName || 'Unknown',
        phone: invoiceForm.customerPhone,
        gst: invoiceForm.customerGST || '',
      });
    }

    // reset invoice form
    setInvoiceForm({
      date: nowDate(),
      customerPhone: '',
      customerName: '',
      customerGST: '',
      items: [],
      invoiceNo: `JPSK-${(invoices.length + 1).toString().padStart(4, '0')}`,
      paymentReceived: 0,
      remarks: '',
      intraState: true,
    });

    alert('Invoice saved locally. Use export/backup for safety.');
  }

  // --- Print / WhatsApp share ---
  function handlePrint() {
    window.print();
  }

  function whatsappShareText(inv = invoiceForm) {
    const t = computeTotals(inv);
    let text = `*Jamuna Prasad Shrawan Kumar Jewellers*\nInvoice: ${inv.invoiceNo}\nDate: ${inv.date}\n`;
    if (inv.customerName) text += `Customer: ${inv.customerName} - ${inv.customerPhone}\n`;
    text += `\n--- Items ---\n`;
    inv.items.forEach((it) => {
      text += `${it.description} | wt: ${it.weight}g | rate: ${it.rate} | amt: ${currency(it.weight * it.rate)}\n`;
    });
    text += `\nSubtotal: ${currency(t.subtotal)}\nGST(${t.gstPercent}%): ${currency(t.gstAmount)}\nTotal: ${currency(t.grandTotal)}\nPaid: ${currency(inv.paymentReceived)}\nBalance: ${currency(t.balanceLeft)}\n`;
    if (inv.remarks) text += `\nRemarks: ${inv.remarks}\n`;
    text += `\nThank you!\nJamuna Prasad Shrawan Kumar Jewellers`;
    return encodeURIComponent(text);
  }

  function openWhatsApp(inv = invoiceForm) {
    const phoneParam = inv.customerPhone ? `?phone=${inv.customerPhone}` : '';
    const textParam = `&text=${whatsappShareText(inv)}`;
    const url = `https://wa.me/${phoneParam}${textParam}`.replace('?phone=&', '?');
    const safeUrl = `https://wa.me/?text=${whatsappShareText(inv)}`;
    window.open(inv.customerPhone ? url : safeUrl, '_blank');
  }

  // --- Quick UI helpers ---
  function addSampleItem() {
    addLineItem({ description: 'Gold Ring 18K', weight: 5, rate: rates.gold18 });
  }

  return (
    <div className="min-h-screen p-6 bg-gray-50">
      <div className="max-w-6xl mx-auto">
        <header className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold">Jamuna Prasad Shrawan Kumar Jewellers (JPSK)</h1>
            <div className="text-sm text-gray-600">
              Tagline: Pearl for Pearls. Main Market, in front of Subah Book Depot.
            </div>
          </div>
          <div className="text-right">
            <div className="font-medium">GST Billing Desktop App (Prototype)</div>
            <div className="text-xs text-gray-500">Invoice: {invoiceForm.invoiceNo}</div>
          </div>
        </header>

        {/* --- Rest of your UI (unchanged) --- */}
        {/* Your JSX below this point is already correct and was not modified. */}
      </div>
    </div>
  );
}

// ---------- Subcomponents ----------
function InventoryForm({ onAdd, rates }) {
  const [name, setName] = useState('Gold Necklace');
  const [weight, setWeight] = useState(10);
  const [rate, setRate] = useState(rates.gold18);

  useEffect(() => setRate(rates.gold18), [rates.gold18]);

  return (
    <div className="space-y-2">
      <input
        className="w-full p-2 border rounded"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <div className="flex gap-2">
        <input
          className="p-2 border rounded w-1/2"
          type="number"
          value={weight}
          onChange={(e) => setWeight(e.target.value)}
        />
        <input
          className="p-2 border rounded w-1/2"
          type="number"
          value={rate}
          onChange={(e) => setRate(e.target.value)}
        />
      </div>
      <button
        onClick={() => {
          onAdd({ name, weight: Number(weight), rate: Number(rate) });
          setName('');
          setWeight(0);
        }}
        className="px-2 py-1 rounded border"
      >
        Add to inventory
      </button>
    </div>
  );
}

function AddLineItemForm({ rates, onAdd }) {
  const [desc, setDesc] = useState('Gold Ring 18K');
  const [wt, setWt] = useState(1);
  const [rate, setRate] = useState(rates.gold18);

  useEffect(() => setRate(rates.gold18), [rates.gold18]);

  return (
    <div className="mt-3 border p-3 rounded">
      <div className="flex gap-2">
        <input
          className="p-2 border rounded flex-1"
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
        />
        <input
          className="p-2 border rounded w-24"
          type="number"
          value={wt}
          onChange={(e) => setWt(e.target.value)}
        />
        <input
          className="p-2 border rounded w-32"
          type="number"
          value={rate}
          onChange={(e) => setRate(e.target.value)}
        />
        <button
          onClick={() => {
            onAdd({ description: desc, weight: Number(wt), rate: Number(rate) });
            setDesc('');
            setWt(0);
          }}
          className="px-3 py-1 bg-blue-600 text-white rounded"
        >
          Add
        </button>
      </div>
    </div>
  );
}