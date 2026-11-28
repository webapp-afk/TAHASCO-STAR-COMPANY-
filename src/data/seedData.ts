import type {
  AppNotification,
  Category,
  CompanySettings,
  ErpDatabase,
  Expense,
  InventoryTransaction,
  PaymentMethod,
  Product,
  Sale,
  SaleItem,
  User,
} from '../types/erp';
import { hashPassword, roundMoney } from '../utils/erpLogic';

export function createSeedDatabase(now = new Date()): ErpDatabase {
  const isoNow = now.toISOString();

  const users: User[] = [
    {
      id: 'usr_admin_1',
      name: 'Kwame Boateng',
      username: 'admin',
      email: 'admin@tahascostar.com',
      passwordHash: hashPassword('Admin@2026'),
      role: 'admin',
      active: true,
      createdAt: new Date(now.getFullYear(), 0, 5, 8, 30).toISOString(),
      lastLoginAt: isoNow,
    },
    {
      id: 'usr_staff_1',
      name: 'Ama Mensah',
      username: 'ama.mensah',
      email: 'sales@tahascostar.com',
      passwordHash: hashPassword('Sales@2026'),
      role: 'sales_staff',
      active: true,
      createdAt: new Date(now.getFullYear(), 1, 12, 9, 0).toISOString(),
    },
    {
      id: 'usr_staff_2',
      name: 'Kofi Owusu',
      username: 'kofi.owusu',
      email: 'kofi@tahascostar.com',
      passwordHash: hashPassword('Sales@2026'),
      role: 'sales_staff',
      active: true,
      createdAt: new Date(now.getFullYear(), 3, 4, 9, 15).toISOString(),
    },
  ];

  const categories: Category[] = [
    { id: 'cat_building', name: 'Building Materials', description: 'Cement, steel rods, roofing & aggregates' },
    { id: 'cat_electrical', name: 'Electricals & Lighting', description: 'Cables, switches, LED fixtures & breakers' },
    { id: 'cat_plumbing', name: 'Plumbing & Fittings', description: 'PVC pipes, valves, taps & water tanks' },
    { id: 'cat_tools', name: 'Hardware & Tools', description: 'Hand tools, power drills, fasteners & safety gear' },
    { id: 'cat_paints', name: 'Paints & Finishes', description: 'Emulsion, gloss, primers & brushes' },
  ];

  const products: Product[] = [
    {
      id: 'prod_1',
      sku: 'TSC-CEM-050',
      name: 'Ghacem Super Rapid Cement 50kg',
      categoryId: 'cat_building',
      description: '42.5R Portland limestone cement bag for structural works.',
      costPrice: 82.0,
      sellingPrice: 105.0,
      quantity: 145,
      minStockLevel: 40,
      supplier: 'Ghacem Distributors Ltd',
      createdAt: new Date(now.getFullYear(), 0, 10).toISOString(),
      updatedAt: isoNow,
    },
    {
      id: 'prod_2',
      sku: 'TSC-IRN-12M',
      name: 'High-Tensile Iron Rod 12mm (12m)',
      categoryId: 'cat_building',
      description: 'Reinforcement steel bar BS4449 grade.',
      costPrice: 64.0,
      sellingPrice: 84.0,
      quantity: 90,
      minStockLevel: 25,
      supplier: 'Tema Steel Works',
      createdAt: new Date(now.getFullYear(), 0, 10).toISOString(),
      updatedAt: isoNow,
    },
    {
      id: 'prod_3',
      sku: 'TSC-PNT-20L',
      name: 'Azar Acrylic Emulsion Paint 20L (White)',
      categoryId: 'cat_paints',
      description: 'Washable interior & exterior matte emulsion.',
      costPrice: 310.0,
      sellingPrice: 410.0,
      quantity: 8,
      minStockLevel: 10,
      supplier: 'Azar Chemical Industries',
      createdAt: new Date(now.getFullYear(), 0, 15).toISOString(),
      updatedAt: isoNow,
    },
    {
      id: 'prod_4',
      sku: 'TSC-CBL-25M',
      name: 'Nexans 2.5mm Twin & Earth Cable (100m)',
      categoryId: 'cat_electrical',
      description: 'Pure copper PVC insulated domestic wiring coil.',
      costPrice: 490.0,
      sellingPrice: 620.0,
      quantity: 22,
      minStockLevel: 8,
      supplier: 'Nexans Kabelmetal Ghana',
      createdAt: new Date(now.getFullYear(), 1, 2).toISOString(),
      updatedAt: isoNow,
    },
    {
      id: 'prod_5',
      sku: 'TSC-LED-18W',
      name: 'Philips 18W LED Panel Light (Cool White)',
      categoryId: 'cat_electrical',
      description: 'Recessed ceiling downlight with integrated driver.',
      costPrice: 32.0,
      sellingPrice: 52.0,
      quantity: 64,
      minStockLevel: 15,
      supplier: 'Accra Lighting Hub',
      createdAt: new Date(now.getFullYear(), 1, 8).toISOString(),
      updatedAt: isoNow,
    },
    {
      id: 'prod_6',
      sku: 'TSC-PVC-040',
      name: 'Interplast 4-inch PVC Pressure Pipe (6m)',
      categoryId: 'cat_plumbing',
      description: 'Heavy-duty waste & drainage PVC pipe.',
      costPrice: 58.0,
      sellingPrice: 78.0,
      quantity: 5,
      minStockLevel: 12,
      supplier: 'Interplast Ghana Ltd',
      createdAt: new Date(now.getFullYear(), 1, 18).toISOString(),
      updatedAt: isoNow,
    },
    {
      id: 'prod_7',
      sku: 'TSC-TNK-1000',
      name: 'Polytank 1000L Water Storage Tank',
      categoryId: 'cat_plumbing',
      description: 'UV-stabilized food-grade polyethylene tank.',
      costPrice: 1280.0,
      sellingPrice: 1620.0,
      quantity: 6,
      minStockLevel: 4,
      supplier: 'Polytank Ghana',
      createdAt: new Date(now.getFullYear(), 2, 1).toISOString(),
      updatedAt: isoNow,
    },
    {
      id: 'prod_8',
      sku: 'TSC-DRL-18V',
      name: 'Bosch 18V Cordless Hammer Drill Kit',
      categoryId: 'cat_tools',
      description: 'Includes 2x 2.0Ah Li-ion batteries and carry case.',
      costPrice: 1150.0,
      sellingPrice: 1480.0,
      quantity: 0,
      minStockLevel: 3,
      supplier: 'Bosch Power Tools West Africa',
      createdAt: new Date(now.getFullYear(), 2, 14).toISOString(),
      updatedAt: isoNow,
    },
    {
      id: 'prod_9',
      sku: 'TSC-LCK-MORT',
      name: 'Yale Heavy-Duty Mortise Door Lock Set',
      categoryId: 'cat_tools',
      description: 'Brushed stainless steel lever handle + 3 brass keys.',
      costPrice: 165.0,
      sellingPrice: 235.0,
      quantity: 28,
      minStockLevel: 8,
      supplier: 'Accra Hardware Supply',
      createdAt: new Date(now.getFullYear(), 3, 3).toISOString(),
      updatedAt: isoNow,
    },
    {
      id: 'prod_10',
      sku: 'TSC-ROF-ALU',
      name: 'Aluzinc Long-Span Roofing Sheet (0.45mm)',
      categoryId: 'cat_building',
      description: 'Pre-painted slate-blue corrugated roofing sheet.',
      costPrice: 92.0,
      sellingPrice: 125.0,
      quantity: 110,
      minStockLevel: 30,
      supplier: 'MetalRoof Systems Ltd',
      createdAt: new Date(now.getFullYear(), 4, 11).toISOString(),
      updatedAt: isoNow,
    },
  ];

  // Build deterministic realistic sales over the current year & last 30 days
  const sales: Sale[] = [];
  const saleItems: SaleItem[] = [];
  const inventoryTransactions: InventoryTransaction[] = products.map((p, idx) => ({
    id: `invtx_init_${idx + 1}`,
    productId: p.id,
    productName: p.name,
    sku: p.sku,
    type: 'initial',
    quantityDelta: p.quantity,
    previousQty: 0,
    newQty: p.quantity,
    reason: 'Opening inventory stock balance',
    userId: 'usr_admin_1',
    userName: 'Kwame Boateng',
    createdAt: p.createdAt,
  }));

  const samplePlans: {
    daysAgo: number;
    hour: number;
    cashier: User;
    method: PaymentMethod;
    customer?: string;
    phone?: string;
    discount: number;
    lines: { prodIdx: number; qty: number }[];
  }[] = [
    {
      daysAgo: 0,
      hour: 9,
      cashier: users[1],
      method: 'Mobile Money',
      customer: 'Emmanuel Tetteh',
      phone: '024 412 8891',
      discount: 20,
      lines: [
        { prodIdx: 0, qty: 10 },
        { prodIdx: 4, qty: 4 },
      ],
    },
    {
      daysAgo: 0,
      hour: 11,
      cashier: users[2],
      method: 'Cash',
      customer: 'Grace Osei',
      phone: '050 931 4402',
      discount: 0,
      lines: [
        { prodIdx: 2, qty: 2 },
        { prodIdx: 8, qty: 3 },
      ],
    },
    {
      daysAgo: 1,
      hour: 14,
      cashier: users[1],
      method: 'Bank Transfer',
      customer: 'Adenta Builders Co.',
      phone: '030 255 1100',
      discount: 100,
      lines: [
        { prodIdx: 0, qty: 25 },
        { prodIdx: 1, qty: 15 },
      ],
    },
    {
      daysAgo: 3,
      hour: 10,
      cashier: users[0],
      method: 'Bank Transfer',
      customer: 'Nana Yaw Contracting',
      phone: '024 880 7721',
      discount: 0,
      lines: [
        { prodIdx: 6, qty: 2 },
        { prodIdx: 5, qty: 6 },
      ],
    },
    {
      daysAgo: 6,
      hour: 15,
      cashier: users[1],
      method: 'Mobile Money',
      customer: 'Beatrice Asare',
      discount: 0,
      lines: [
        { prodIdx: 3, qty: 3 },
        { prodIdx: 4, qty: 10 },
      ],
    },
    {
      daysAgo: 11,
      hour: 12,
      cashier: users[2],
      method: 'Cash',
      discount: 50,
      lines: [
        { prodIdx: 9, qty: 18 },
        { prodIdx: 0, qty: 12 },
      ],
    },
    {
      daysAgo: 17,
      hour: 16,
      cashier: users[1],
      method: 'Mobile Money',
      customer: 'Samuel Darko',
      phone: '055 219 0043',
      discount: 0,
      lines: [
        { prodIdx: 1, qty: 12 },
        { prodIdx: 8, qty: 4 },
      ],
    },
    {
      daysAgo: 23,
      hour: 10,
      cashier: users[0],
      method: 'Bank Transfer',
      customer: 'Horizon Estates Ltd',
      discount: 150,
      lines: [
        { prodIdx: 0, qty: 35 },
        { prodIdx: 9, qty: 24 },
      ],
    },
    {
      daysAgo: 42,
      hour: 13,
      cashier: users[1],
      method: 'Cash',
      discount: 0,
      lines: [
        { prodIdx: 3, qty: 4 },
        { prodIdx: 2, qty: 3 },
      ],
    },
    {
      daysAgo: 75,
      hour: 11,
      cashier: users[2],
      method: 'Mobile Money',
      customer: 'Tema East Hardware',
      discount: 80,
      lines: [
        { prodIdx: 1, qty: 20 },
        { prodIdx: 5, qty: 10 },
      ],
    },
  ];

  // Also add earlier-month historical transactions in the current year so Monthly Revenue has rich monthly data
  const currentMonth = now.getMonth();
  for (let m = 0; m < currentMonth; m++) {
    if (now.getTime() - new Date(now.getFullYear(), m, 14).getTime() > 35 * 86_400_000) {
      const mDate = new Date(now.getFullYear(), m, 14, 11, 30);
      const prodA = products[m % 4];
      const prodB = products[(m + 3) % products.length];
      const qtyA = 6 + (m % 5) * 2;
      const qtyB = 4 + (m % 3);
      const items: SaleItem[] = [
        {
          id: `sitem_m_${m}_1`,
          saleId: `sale_m_${m}`,
          productId: prodA.id,
          sku: prodA.sku,
          productName: prodA.name,
          quantity: qtyA,
          unitPrice: prodA.sellingPrice,
          unitCost: prodA.costPrice,
          lineTotal: roundMoney(prodA.sellingPrice * qtyA),
        },
        {
          id: `sitem_m_${m}_2`,
          saleId: `sale_m_${m}`,
          productId: prodB.id,
          sku: prodB.sku,
          productName: prodB.name,
          quantity: qtyB,
          unitPrice: prodB.sellingPrice,
          unitCost: prodB.costPrice,
          lineTotal: roundMoney(prodB.sellingPrice * qtyB),
        },
      ];
      const subtotal = roundMoney(items.reduce((s, i) => s + i.lineTotal, 0));
      const totalCost = roundMoney(items.reduce((s, i) => s + i.unitCost * i.quantity, 0));
      const mm = String(m + 1).padStart(2, '0');
      sales.push({
        id: `sale_m_${m}`,
        receiptNumber: `TSC-${now.getFullYear()}${mm}14-0001`,
        cashierId: users[m % 2 === 0 ? 1 : 0].id,
        cashierName: users[m % 2 === 0 ? 1 : 0].name,
        customerName: 'Regular Trade Customer',
        subtotal,
        discountAmount: 0,
        totalAmount: subtotal,
        amountPaid: subtotal,
        changeGiven: 0,
        balanceDue: 0,
        paymentMethod: m % 2 === 0 ? 'Cash' : 'Bank Transfer',
        totalCost,
        createdAt: mDate.toISOString(),
      });
      saleItems.push(...items);
    }
  }

  samplePlans.forEach((plan, index) => {
    const dt = new Date(now);
    dt.setDate(dt.getDate() - plan.daysAgo);
    dt.setHours(plan.hour, (index * 13) % 55, 0, 0);
    const saleId = `sale_seed_${index + 1}`;
    const yyyy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    const receiptNumber = `TSC-${yyyy}${mm}${dd}-000${index + 1}`;

    const items: SaleItem[] = plan.lines.map((l, lIdx) => {
      const prod = products[l.prodIdx];
      return {
        id: `sitem_seed_${index + 1}_${lIdx + 1}`,
        saleId,
        productId: prod.id,
        sku: prod.sku,
        productName: prod.name,
        quantity: l.qty,
        unitPrice: prod.sellingPrice,
        unitCost: prod.costPrice,
        lineTotal: roundMoney(prod.sellingPrice * l.qty),
      };
    });

    const subtotal = roundMoney(items.reduce((s, i) => s + i.lineTotal, 0));
    const totalAmount = roundMoney(Math.max(0, subtotal - plan.discount));
    const totalCost = roundMoney(items.reduce((s, i) => s + i.unitCost * i.quantity, 0));
    const amountPaid = Math.ceil(totalAmount / 10) * 10;
    const changeGiven = roundMoney(amountPaid - totalAmount);

    sales.push({
      id: saleId,
      receiptNumber,
      cashierId: plan.cashier.id,
      cashierName: plan.cashier.name,
      customerName: plan.customer,
      customerPhone: plan.phone,
      subtotal,
      discountAmount: plan.discount,
      totalAmount,
      amountPaid,
      changeGiven,
      balanceDue: 0,
      paymentMethod: plan.method,
      totalCost,
      createdAt: dt.toISOString(),
    });
    saleItems.push(...items);
  });

  sales.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const pad2 = (n: number) => String(n).padStart(2, '0');
  const thisMonthStr = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 15);
  const prevMonthStr = `${prevMonthDate.getFullYear()}-${pad2(prevMonthDate.getMonth() + 1)}`;

  const expenses: Expense[] = [
    {
      id: 'exp_1',
      name: 'Main Warehouse Monthly Rent',
      category: 'Rent & Facilities',
      amount: 3200,
      date: `${thisMonthStr}-02`,
      notes: 'Spintex Road Depot #4',
      recordedById: 'usr_admin_1',
      recordedByName: 'Kwame Boateng',
      createdAt: new Date(now.getFullYear(), now.getMonth(), 2, 10, 0).toISOString(),
    },
    {
      id: 'exp_2',
      name: 'ECG Commercial Power Bill',
      category: 'Utilities',
      amount: 640,
      date: `${thisMonthStr}-08`,
      notes: 'Showroom and warehouse meter',
      recordedById: 'usr_admin_1',
      recordedByName: 'Kwame Boateng',
      createdAt: new Date(now.getFullYear(), now.getMonth(), 8, 14, 20).toISOString(),
    },
    {
      id: 'exp_3',
      name: 'Delivery Truck Fuel & Maintenance',
      category: 'Logistics & Transport',
      amount: 1180,
      date: `${thisMonthStr}-15`,
      notes: 'Tema port pickup & customer deliveries',
      recordedById: 'usr_admin_1',
      recordedByName: 'Kwame Boateng',
      createdAt: new Date(now.getFullYear(), now.getMonth(), 15, 16, 45).toISOString(),
    },
    {
      id: 'exp_4',
      name: 'Previous Month Staff Allowances',
      category: 'Payroll & Allowances',
      amount: 2450,
      date: `${prevMonthStr}-25`,
      notes: 'Overtime and loading crew',
      recordedById: 'usr_admin_1',
      recordedByName: 'Kwame Boateng',
      createdAt: prevMonthDate.toISOString(),
    },
  ];

  const settings: CompanySettings = {
    companyName: 'TAHASCO STAR COMPANY',
    phone: '+233 30 281 4920',
    email: 'accounts@tahascostar.com',
    address: 'Plot 14, Spintex Industrial Zone, Accra, Ghana',
    currencyCode: 'GHS',
    currencySymbol: 'GHS',
    receiptFooter: 'Thank you for doing business with TAHASCO STAR COMPANY',
    defaultLowStockThreshold: 10,
    lowStockEmailEnabled: true,
    adminAlertEmail: 'admin@tahascostar.com',
  };

  const notifications: AppNotification[] = [
    {
      id: 'notif_1',
      type: 'out_of_stock',
      title: 'Out of Stock Alert',
      message: 'Bosch 18V Cordless Hammer Drill Kit (TSC-DRL-18V) has 0 units remaining.',
      createdAt: isoNow,
      read: false,
      targetRoute: 'inventory',
      referenceId: 'prod_8',
    },
    {
      id: 'notif_2',
      type: 'low_stock',
      title: 'Low Stock Warning',
      message: 'Interplast 4-inch PVC Pressure Pipe (6m) is down to 5 units (minimum 12).',
      createdAt: isoNow,
      read: false,
      targetRoute: 'inventory',
      referenceId: 'prod_6',
    },
    {
      id: 'notif_3',
      type: 'low_stock',
      title: 'Low Stock Warning',
      message: 'Azar Acrylic Emulsion Paint 20L (White) is down to 8 units (minimum 10).',
      createdAt: isoNow,
      read: false,
      targetRoute: 'inventory',
      referenceId: 'prod_3',
    },
  ];

  return {
    schemaVersion: 1,
    users,
    categories,
    products,
    inventoryTransactions,
    sales,
    saleItems,
    expenses,
    settings,
    passwordResetTokens: [],
    notifications,
    emailAlertLogs: [],
  };
}
