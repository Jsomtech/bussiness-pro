# Ganacsi Pro — Hagaha Isticmaalaha / User Guide (Somali & English)

## Qaybta 1: Af-Soomaali

### 1. Diiwaangelinta & Diyaarinta Ganacsiga (Onboarding)
1. Booqo `/register` si aad u abuurto akoonka mulkiilaha.
2. Raac 11-ka tallaabo ee hagaha: geli magaca ganacsiga, nooca ganacsiga, magaalada (tusaale Baydhabo ama Muqdisho), lacagta (USD ama SOS), laanta koowaad, iyo hababka lacag-bixinta (Cash, EVC Plus, Zaad, Sahal, Bangi).
3. Ku dar alaabtaada koowaad iyo shaqaalahaaga.

### 2. Shaashadda Iibka (POS) & Rasiidka
- Fur **Iibka Degdegga ah (POS)** (`/app/pos`).
- Ku iskaani barcode-ka alaabta ama ku dhufo shayga si uu dambiisha u galo.
- Haddii iibku yahay **Deyn (Credit)** ama **Qayb-bixin (Partial)**, dooro macmiil diiwaangashan.
- Marka aad qaaddo **EVC Plus / Zaad / Sahal**, ku qor lambarka tixraaca SMS-ka.
- Guji **Dhammaystir Iibka** si kaydku hal mar uga go'o, rasiidkuna ugu soo baxo daabacaad ama PDF.

### 3. Kaydka, Iibsiga & Kharashaadka
- **Alaabta dib loo iibinayo**: Ku diiwaangeli **Iibsiga Alaabta (Purchases)** oo guji **Guddoon Alaabta** si kaydku u kordho.
- **Kharashaadka shaqada** (Kiro, Koronto, Mushahar, Gaadiid): Ku diiwaangeli **Kharashaadka (Expenses)** kuna lifaaq sawirka rasiidka.

---

## Part 2: English

### 1. Workspace Onboarding
1. Register at `/register` and complete the guided 11-step setup to provision your isolated business workspace, main branch, base currency, and payment channels.

### 2. Daily POS, Credit Sales & Returns
- Navigate to **Point of Sale** (`/app/pos`) to scan barcodes or search SKUs.
- Select a customer for partial or credit sales; balances automatically post to the immutable customer receivable ledger (`/app/customers/[id]`).
- Process returns from `/app/sales/[id]` with a mandatory reason and restock option — original invoices are never erased.

### 3. Financial Reports & Reconciliation
- Verify mobile-money references against provider statements in **Payments** (`/app/payments`).
- Generate, print/PDF, or export CSV across all 15 operational and Profit & Loss Estimate reports in **Reports & Analytics** (`/app/reports`).
