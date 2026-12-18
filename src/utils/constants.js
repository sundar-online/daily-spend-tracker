// ── Constants ────────────────────────────────────────────────────────────────

export const MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
];

export const TODAY = new Date();
export const CURRENT_MONTH = TODAY.getMonth();
export const CURRENT_YEAR = TODAY.getFullYear();

export const DEFAULT_CATS = {
    Food: { icon: "🍽️", color: "#f97316", subs: ["Biryani", "Egg", "Snacks", "Groceries", "Coffee"], essential: true, type: "expense", isActive: true },
    Housing: { icon: "🏠", color: "#6366f1", subs: ["Rent", "Maintenance", "Property Tax", "Repairs"], essential: true, type: "expense", isActive: true },
    Transportation: { icon: "🚌", color: "#0ea5e9", subs: ["Fuel", "Metro", "Bus", "Cab", "Auto", "Parking"], essential: true, type: "expense", isActive: true },
    Education: { icon: "🎓", color: "#3b82f6", subs: ["Tuition", "Books", "Courses", "Exam Fees"], essential: true, type: "expense", isActive: true },
    Healthcare: { icon: "🏥", color: "#10b981", subs: ["Doctor", "Medicine", "Lab Tests", "Insurance"], essential: true, type: "expense", isActive: true },
    Shopping: { icon: "🛍️", color: "#ec4899", subs: ["Clothes", "Electronics", "Books", "Accessories"], essential: false, type: "expense", isActive: true },
    Entertainment: { icon: "🎬", color: "#a855f7", subs: ["Movies", "Streaming", "Games", "Events"], essential: false, type: "expense", isActive: true },
    Utilities: { icon: "💡", color: "#eab308", subs: ["Electricity", "Water", "Internet", "Mobile Recharge", "Gas"], essential: true, type: "expense", isActive: true },
    Personal: { icon: "💇", color: "#14b8a6", subs: ["Grooming", "Fitness", "Gifts", "Donations"], essential: false, type: "expense", isActive: true },
    "Financial charges": { icon: "💳", color: "#ef4444", subs: ["Bank Fees", "Late Fee", "Interest", "Taxes"], essential: true, type: "expense", isActive: true },
    Others: { icon: "📋", color: "#64748b", subs: ["Miscellaneous", "General"], essential: false, type: "expense", isActive: true },
    // Preserved legacy default keys so existing user records remain seamless
    Travel: { icon: "🚗", color: "#06b6d4", subs: ["College", "Bike", "Bus", "Fuel", "Cab"], essential: true, type: "expense", isActive: true },
    Bills: { icon: "📋", color: "#8b5cf6", subs: ["Rent", "Mobile Recharge", "Electricity", "Internet", "Water"], essential: true, type: "expense", isActive: true },
    Health: { icon: "💊", color: "#10b981", subs: ["Medicine", "Doctor", "Gym"], essential: true, type: "expense", isActive: true },
};

export const DEFAULT_INCOME_CATS = {
    Salary: { icon: "💼", color: "#059669", subs: ["Monthly Pay", "Bonus", "Reimbursement"], type: "income", isActive: true },
    Freelancing: { icon: "🌐", color: "#0ea5e9", subs: ["Consulting", "Contract", "Project Fee"], type: "income", isActive: true },
    Business: { icon: "💼", color: "#6366f1", subs: ["Sales", "Retainer", "Profit Draw"], type: "income", isActive: true },
    Allowance: { icon: "🎁", color: "#f59e0b", subs: ["Parents", "Stipend", "Pocket Money"], type: "income", isActive: true },
    Interest: { icon: "💰", color: "#10b981", subs: ["Savings Interest", "FD Interest", "RD Interest"], type: "income", isActive: true },
    Dividends: { icon: "🎯", color: "#8b5cf6", subs: ["Equity Dividend", "Mutual Fund Payout"], type: "income", isActive: true },
    "Rental income": { icon: "🏠", color: "#14b8a6", subs: ["House Rent", "Shop Rent"], type: "income", isActive: true },
    Others: { icon: "💰", color: "#64748b", subs: ["Refund", "Cashback", "Other"], type: "income", isActive: true },
};

export const TRANSACTION_TYPES = [
    { id: "expense", label: "Expense", group: "outflow", color: "var(--danger)" },
    { id: "income", label: "Income", group: "inflow", color: "var(--success)" },
    { id: "savings_contribution", label: "Savings Contribution", group: "savings", color: "var(--fin-savings, #0D9488)" },
    { id: "investment_contribution", label: "Investment Contribution", group: "investment", color: "var(--primary)" },
    { id: "transfer", label: "Account Transfer", group: "transfer", color: "var(--primary)" },
    { id: "refund", label: "Refund", group: "refund", color: "var(--success)" },
    { id: "debt_repayment", label: "Debt Repayment", group: "liability", color: "var(--warning)" },
    { id: "interest", label: "Interest Income", group: "inflow", color: "var(--success)" },
    { id: "dividend", label: "Dividend Income", group: "inflow", color: "var(--success)" },
];

export const ACCOUNT_TYPES = [
    { id: "cash", label: "Cash", kind: "asset", color: "#10b981", icon: "LuBanknote" },
    { id: "savings", label: "Savings Account", kind: "asset", color: "#6366f1", icon: "LuLandmark" },
    { id: "current", label: "Current Account", kind: "asset", color: "#3b82f6", icon: "LuBuilding2" },
    { id: "upi_wallet", label: "UPI Wallet", kind: "asset", color: "#06b6d4", icon: "LuSmartphone" },
    { id: "fixed_deposit", label: "Fixed Deposit", kind: "asset", color: "#8b5cf6", icon: "LuLock" },
    { id: "recurring_deposit", label: "Recurring Deposit", kind: "asset", color: "#14b8a6", icon: "LuRepeat" },
    { id: "credit_card", label: "Credit Card", kind: "liability", color: "#f97316", icon: "LuCreditCard" },
    { id: "loan", label: "Loan", kind: "liability", color: "#ef4444", icon: "LuScale" },
];

export const CATEGORY_COLORS = {
    Food: "#EF4444",
    Housing: "#6366F1",
    Transportation: "#0EA5E9",
    Education: "#3B82F6",
    Healthcare: "#10B981",
    Bills: "#8B5CF6",
    Travel: "#64748B",
    Shopping: "#D946EF",
    Entertainment: "#A855F7",
    Utilities: "#EAB308",
    Personal: "#14B8A6",
    "Financial charges": "#EF4444",
    Others: "#64748B",
    Health: "#10B981",
    Savings: "#0D9488",
    "Emergency Fund": "#EF4444",
    Investment: "#3B82F6",
    Gold: "#F59E0B",
    Custom: "#6366F1",
};

export const PAYMENT_METHODS = ["Cash", "Bank", "UPI", "Debit Card", "Credit Card", "Net Banking", "Wallet"];

export const GOAL_TYPES = [
    { id: "emergency_fund", label: "Emergency Fund", icon: "LuShieldCheck", color: "#10b981" },
    { id: "education", label: "Education", icon: "LuGraduationCap", color: "#3b82f6" },
    { id: "laptop", label: "Laptop & Tech", icon: "LuSmartphone", color: "#6366f1" },
    { id: "vehicle", label: "Vehicle", icon: "LuCar", color: "#0ea5e9" },
    { id: "house", label: "House / Property", icon: "LuHouse", color: "#8b5cf6" },
    { id: "travel", label: "Travel", icon: "LuPlane", color: "#f97316" },
    { id: "retirement", label: "Retirement", icon: "LuLandmark", color: "#14b8a6" },
    { id: "custom", label: "Custom Goal", icon: "LuTarget", color: "#ec4899" },
];

export const GOAL_PRIORITIES = [
    { id: "high", label: "High", color: "#ef4444" },
    { id: "medium", label: "Medium", color: "#f59e0b" },
    { id: "low", label: "Low", color: "#10b981" },
];

export const INVESTMENT_ASSET_CLASSES = [
    { id: "stocks", label: "Stocks", color: "#6366f1", defaultValuationMode: "per_unit" },
    { id: "mutual_funds", label: "Mutual Funds", color: "#8b5cf6", defaultValuationMode: "per_unit" },
    { id: "etfs", label: "ETFs", color: "#3b82f6", defaultValuationMode: "per_unit" },
    { id: "fixed_deposit", label: "Fixed Deposit", color: "#10b981", defaultValuationMode: "total_value" },
    { id: "recurring_deposit", label: "Recurring Deposit", color: "#14b8a6", defaultValuationMode: "total_value" },
    { id: "gold", label: "Gold", color: "#f59e0b", defaultValuationMode: "per_unit" },
    { id: "bonds", label: "Bonds", color: "#0ea5e9", defaultValuationMode: "total_value" },
    { id: "ppf", label: "PPF", color: "#059669", defaultValuationMode: "total_value" },
    { id: "epf", label: "EPF", color: "#22c55e", defaultValuationMode: "total_value" },
    { id: "nps", label: "NPS", color: "#06b6d4", defaultValuationMode: "total_value" },
    { id: "real_estate", label: "Real Estate", color: "#ec4899", defaultValuationMode: "total_value" },
    { id: "custom", label: "Custom Asset", color: "#64748b", defaultValuationMode: "total_value" },
];

export const INVESTMENT_TRANSACTION_TYPES = [
    { id: "buy", label: "Buy", cashSign: -1 },
    { id: "sell", label: "Sell", cashSign: 1 },
    { id: "sip", label: "SIP Contribution", cashSign: -1 },
    { id: "dividend", label: "Dividend", cashSign: 1 },
    { id: "interest", label: "Interest", cashSign: 1 },
    { id: "deposit", label: "Deposit", cashSign: -1 },
    { id: "withdrawal", label: "Withdrawal", cashSign: 1 },
    { id: "fee", label: "Fee / Charges", cashSign: -1 },
    { id: "corporate_action", label: "Corporate Action", cashSign: 0 },
];

export const ASSET_CATEGORIES = [
    { id: "real_estate", label: "Real Estate / Property" },
    { id: "gold_physical", label: "Gold & Jewellery" },
    { id: "vehicle", label: "Vehicle" },
    { id: "security_deposit", label: "Security Deposits" },
    { id: "business_equity", label: "Business Equity" },
    { id: "custom", label: "Other Asset" },
];

export const LIABILITY_CATEGORIES = [
    { id: "home_loan", label: "Home Loan" },
    { id: "car_loan", label: "Vehicle Loan" },
    { id: "education_loan", label: "Education Loan" },
    { id: "personal_loan", label: "Personal Loan" },
    { id: "credit_card", label: "Credit Card Balance" },
    { id: "other_loan", label: "Other Liability" },
];

export const STORAGE_KEY = "smart_expense_v2";
export const SESSION_KEY = "smart_exp_session_v2";

export const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const EMOJI_OPTIONS = ["🍽️", "🚗", "📋", "🛍️", "💊", "🎬", "🎮", "📚", "🏠", "💼", "✈️", "🎵", "🏋️", "☕", "🍕", "🎁", "💡", "📱", "👕", "🐾", "🎓", "💳", "🔧", "🌐", "🎨", "🧹", "🚌", "💇", "🎪", "🧃"];

export const COLOR_OPTIONS = ["#f97316", "#06b6d4", "#8b5cf6", "#ec4899", "#10b981", "#f43f5e", "#3b82f6", "#fbbf24", "#a78bfa", "#14b8a6", "#e11d48", "#84cc16"];
