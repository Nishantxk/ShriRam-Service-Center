# Feature Specification: Borrower Credit Ledger & WhatsApp Receipts

## 1. Feature Purpose

In agricultural and highway petrol pumps across India, local fleet operators, transport companies, and farmers purchase fuel on credit (*Khata / Udhar*). They settle their accounts periodically in cash or via bank transfers (*Jama*).

The **Borrower Data** module (`src/pages/BorrowerData.jsx`) and its integration into **DailyDataNew.jsx** provide:
1. Master registry of all authorized credit customers.
2. Real-time balance updates upon fuel purchase or payment.
3. Complete date-stamped transaction ledger per customer.
4. Instant WhatsApp payment receipt and fuel purchase debit notifications.
5. Exportable customer financial statements in Excel.

---

## 2. Credit Lifecycle: Double-Entry Transactions

Every financial interaction with a customer creates an immutable transaction entry in `borrowerTransactions_{borrowerId}`:

### 2.1 Credit Sale (New Borrower / Debt Entry)
- **Initiated From**: `DailyDataNew.jsx` -> *New Borrower* row on active dispensing machine.
- **Parameters**: Customer Name, Fuel Type (e.g., HSD), Liters Dispensed, Unit Rate, Total Amount.
- **Transaction Type**: `DEBT`
- **Balance Impact**: $\text{New Balance} = \text{Old Balance} + \text{Amount}$
- **WhatsApp Notice**: Triggers WhatsApp message confirming fuel quantity and new running balance.

### 2.2 Payment Received (Jama Entry)
- **Initiated From**: `DailyDataNew.jsx` (attendant collecting cash at pump) or `BorrowerData.jsx` (direct office settlement).
- **Parameters**: Customer Name, Amount Received (₹).
- **Transaction Type**: `PAYMENT`
- **Balance Impact**: $\text{New Balance} = \max(0, \text{Old Balance} - \text{Amount})$
- **Cashflow Impact**: Increases the Machine Expected Revenue (attendant must account for this cash in shift hand-over).
- **WhatsApp Receipt**: Dispatches formal payment receipt with previous and updated remaining debt.

---

## 3. Dynamic WhatsApp Template Engine

WhatsApp messages are compiled client-side using customizable templates saved in `localStorage.getItem('messageTemplates')`.

### Available Interpolation Tokens:
- `{borrowerName}`: Customer's registered name.
- `{date}`: Transaction date formatted as `DD/MM/YY`.
- `{amount}`: Transaction monetary value in Indian Rupee format (e.g., `₹5,000`).
- `{oldBalance}`: Outstanding balance prior to transaction.
- `{newBalance}`: Remaining balance after transaction.
- `{liters}`: Fuel quantity dispensed (for credit purchases).
- `{fuelType}`: Fuel product grade (XP95, MS, HSD, XG).
- `{businessName}`: Station name (*ShriRam Services Center*).
- `{phoneNumber}`: Station office phone number.

### Dispatch Protocol
Messages are launched directly into WhatsApp Web or the WhatsApp Mobile App via:
```javascript
const whatsappUrl = `https://wa.me/${borrower.phone}?text=${encodeURIComponent(message)}`;
window.open(whatsappUrl, '_blank');
```
Once opened, the application flags the transaction row as `sent: true`.
