import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { Expense, MonthlyRent, Payment, Room, Student } from '../types';

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function downloadDigitalReceiptPDF(payment: Payment, pgName = 'Royal PG – Boys & Girls Accommodation') {
  const doc = new jsPDF();

  // Royal Blue Header Banner
  doc.setFillColor(15, 37, 87); // Deep Royal Blue
  doc.rect(0, 0, 210, 42, 'F');

  // Gold Accent Strip
  doc.setFillColor(217, 155, 38); // Royal Gold
  doc.rect(0, 42, 210, 3, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.text('ROYAL PG', 14, 18);
  doc.setFontSize(10);
  doc.text('Boys & Girls Luxury Co-Living Accommodation · Digital Rent Receipt', 14, 26);
  doc.text(`Receipt No: ${payment.receiptNumber}`, 14, 34);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(13);
  doc.text('Verified Payment Confirmation', 14, 58);

  autoTable(doc, {
    startY: 64,
    head: [['Field', 'Verified Details']],
    body: [
      ['Receipt Number', payment.receiptNumber],
      ['Transaction ID', payment.transactionId],
      ['Gateway Order ID', payment.gatewayOrderId || 'Direct Desk Verification'],
      ['Gateway Signature', payment.gatewaySignature || 'Verified Cash Entry'],
      ['Student Full Name', payment.studentName],
      ['Room Number', `Room ${payment.roomNumber}`],
      ['Billing Month', payment.paymentMonth],
      ['Payment Method', `${payment.paymentMethod} (${payment.gatewayProvider})`],
      ['Amount Paid (INR)', `Rs. ${payment.amount.toLocaleString('en-IN')}`],
      ['Payment Status', payment.status.toUpperCase()],
      ['Payment Timestamp', payment.paymentDate],
    ],
    headStyles: {
      fillColor: [15, 37, 87],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    styles: {
      fontSize: 10,
      cellPadding: 4,
    },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 175;
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Issued electronically by ${pgName}. Transaction verified against monthly rent ledger.`,
    14,
    finalY + 14
  );

  doc.save(`RoyalPG_Receipt_${payment.receiptNumber}.pdf`);
}

export function exportReportToPDF(
  reportTitle: string,
  subtitle: string,
  headers: string[],
  rows: (string | number)[][],
  fileName: string
) {
  const doc = new jsPDF();

  doc.setFillColor(15, 37, 87);
  doc.rect(0, 0, 210, 36, 'F');
  doc.setFillColor(217, 155, 38);
  doc.rect(0, 36, 210, 2.5, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(17);
  doc.text(`ROYAL PG — ${reportTitle.toUpperCase()}`, 14, 16);
  doc.setFontSize(9);
  doc.text(subtitle, 14, 25);

  autoTable(doc, {
    startY: 46,
    head: [headers],
    body: rows,
    headStyles: {
      fillColor: [15, 37, 87],
      textColor: [255, 255, 255],
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    styles: {
      fontSize: 8.5,
      cellPadding: 3,
    },
  });

  doc.save(`${fileName}.pdf`);
}

export function exportReportToExcel(
  sheetName: string,
  data: Record<string, string | number>[],
  fileName: string
) {
  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, `${fileName}.xlsx`);
}

export function buildAllReportData(
  reportType: string,
  rooms: Room[],
  students: Student[],
  rents: MonthlyRent[],
  payments: Payment[],
  expenses: Expense[] = []
): {
  title: string;
  subtitle: string;
  headers: string[];
  rows: (string | number)[][];
  excelRows: Record<string, string | number>[];
} {
  const generatedOn = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  switch (reportType) {
    case 'expenses': {
      const headers = [
        'Date',
        'Title',
        'Category',
        'Amount (INR)',
        'Payment Mode',
        'Paid To / Vendor',
        'Receipt #',
        'Notes',
      ];
      const rows = expenses.map((exp) => [
        exp.expenseDate,
        exp.title,
        exp.category,
        exp.amount,
        exp.paymentMethod,
        exp.vendorName || '-',
        exp.receiptNumber || '-',
        exp.notes || '-',
      ]);
      const excelRows = expenses.map((exp) => ({
        Date: exp.expenseDate,
        Month: exp.expenseMonth,
        Title: exp.title,
        Category: exp.category,
        Amount_INR: exp.amount,
        Payment_Method: exp.paymentMethod,
        Vendor_Or_Staff: exp.vendorName || '',
        Receipt_Number: exp.receiptNumber || '',
        Notes: exp.notes || '',
      }));
      return {
        title: 'PG Operating Expenses & Utility Bills Ledger',
        subtitle: `Generated on ${generatedOn} · Utility Bills, Staff Salaries, Maintenance & Operations`,
        headers,
        rows,
        excelRows,
      };
    }

    case 'daily_payments': {
      const headers = ['Receipt No', 'Date', 'Student', 'Room', 'Month', 'Method', 'Transaction ID', 'Amount (INR)', 'Status'];
      const rows = payments.map((p) => [
        p.receiptNumber,
        p.paymentDate,
        p.studentName,
        p.roomNumber,
        p.paymentMonth,
        p.paymentMethod,
        p.transactionId,
        p.amount,
        p.status,
      ]);
      const excelRows = payments.map((p) => ({
        Receipt_No: p.receiptNumber,
        Date: p.paymentDate,
        Student_Name: p.studentName,
        Room_Number: p.roomNumber,
        Billing_Month: p.paymentMonth,
        Payment_Method: p.paymentMethod,
        Gateway: p.gatewayProvider,
        Transaction_ID: p.transactionId,
        Amount_INR: p.amount,
        Status: p.status,
      }));
      return {
        title: 'Daily Payment Transactions Report',
        subtitle: `Generated on ${generatedOn} · Verified Gateway & Cash Desk Collections`,
        headers,
        rows,
        excelRows,
      };
    }

    case 'monthly_rent': {
      const headers = ['Month', 'Student', 'Category', 'Room', 'Monthly Rent', 'Paid', 'Remaining Balance', 'Status', 'Due Date'];
      const rows = rents.map((r) => [
        r.monthLabel,
        r.studentName,
        r.gender,
        r.roomNumber,
        r.monthlyRent,
        r.amountPaid,
        r.remainingBalance,
        r.paymentStatus,
        r.dueDate,
      ]);
      const excelRows = rents.map((r) => ({
        Billing_Month: r.monthLabel,
        Month_Code: r.paymentMonth,
        Student_Name: r.studentName,
        Category: r.gender,
        Room_Number: r.roomNumber,
        Monthly_Rent_INR: r.monthlyRent,
        Amount_Paid_INR: r.amountPaid,
        Remaining_Balance_INR: r.remainingBalance,
        Status: r.paymentStatus,
        Due_Date: r.dueDate,
      }));
      return {
        title: 'Monthly Rent Ledger Report',
        subtitle: `Generated on ${generatedOn} · Complete Monthly Rent Accounts`,
        headers,
        rows,
        excelRows,
      };
    }

    case 'student_wise': {
      const headers = ['Student Name', 'Category', 'Room / Bed', 'Mobile', 'Monthly Rent', 'Total Paid', 'Total Pending', 'Status'];
      const rows = students.map((s) => {
        const stuRents = rents.filter((r) => r.studentId === s.id);
        const totalPaid = stuRents.reduce((acc, r) => acc + r.amountPaid, 0);
        const totalPending = stuRents.reduce((acc, r) => acc + r.remainingBalance, 0);
        return [
          s.fullName,
          s.gender,
          `Room ${s.roomNumber} (${s.bedNumber})`,
          s.mobile,
          s.monthlyRent,
          totalPaid,
          totalPending,
          s.status,
        ];
      });
      const excelRows = students.map((s) => {
        const stuRents = rents.filter((r) => r.studentId === s.id);
        const totalPaid = stuRents.reduce((acc, r) => acc + r.amountPaid, 0);
        const totalPending = stuRents.reduce((acc, r) => acc + r.remainingBalance, 0);
        return {
          Student_Name: s.fullName,
          Category: s.gender,
          Room_Number: s.roomNumber,
          Bed_Number: s.bedNumber,
          Mobile: s.mobile,
          Email: s.email,
          Monthly_Rent_INR: s.monthlyRent,
          Advance_INR: s.advanceAmount,
          Total_Rent_Paid_INR: totalPaid,
          Total_Pending_INR: totalPending,
          Resident_Status: s.status,
        };
      });
      return {
        title: 'Student-Wise Payment & Ledger Summary',
        subtitle: `Generated on ${generatedOn} · Cumulative Paid & Pending Per Resident`,
        headers,
        rows,
        excelRows,
      };
    }

    case 'pending_rent': {
      const pendingRents = rents.filter((r) => r.remainingBalance > 0);
      const headers = ['Student', 'Category', 'Room', 'Month', 'Monthly Rent', 'Paid', 'Pending Balance', 'Due Date', 'Status'];
      const rows = pendingRents.map((r) => [
        r.studentName,
        r.gender,
        r.roomNumber,
        r.monthLabel,
        r.monthlyRent,
        r.amountPaid,
        r.remainingBalance,
        r.dueDate,
        r.paymentStatus,
      ]);
      const excelRows = pendingRents.map((r) => ({
        Student_Name: r.studentName,
        Category: r.gender,
        Room_Number: r.roomNumber,
        Billing_Month: r.monthLabel,
        Monthly_Rent_INR: r.monthlyRent,
        Amount_Paid_INR: r.amountPaid,
        Pending_Balance_INR: r.remainingBalance,
        Due_Date: r.dueDate,
        Status: r.paymentStatus,
      }));
      return {
        title: 'Pending & Partially Paid Rent Report',
        subtitle: `Generated on ${generatedOn} · Dues Requiring Follow-Up`,
        headers,
        rows,
        excelRows,
      };
    }

    case 'total_income': {
      const months = Array.from(new Set(rents.map((r) => r.paymentMonth))).sort().reverse();
      const headers = ['Month', 'Active Accounts', 'Expected Rent (INR)', 'Collected (INR)', 'Pending (INR)', 'Collection Rate'];
      const rows = months.map((m) => {
        const mRents = rents.filter((r) => r.paymentMonth === m);
        const expected = mRents.reduce((s, r) => s + r.monthlyRent, 0);
        const collected = mRents.reduce((s, r) => s + r.amountPaid, 0);
        const pending = mRents.reduce((s, r) => s + r.remainingBalance, 0);
        const rate = expected > 0 ? `${Math.round((collected / expected) * 100)}%` : '0%';
        return [mRents[0]?.monthLabel || m, mRents.length, expected, collected, pending, rate];
      });
      const excelRows = months.map((m) => {
        const mRents = rents.filter((r) => r.paymentMonth === m);
        const expected = mRents.reduce((s, r) => s + r.monthlyRent, 0);
        const collected = mRents.reduce((s, r) => s + r.amountPaid, 0);
        const pending = mRents.reduce((s, r) => s + r.remainingBalance, 0);
        return {
          Billing_Month: mRents[0]?.monthLabel || m,
          Accounts_Count: mRents.length,
          Expected_Rent_INR: expected,
          Amount_Received_INR: collected,
          Pending_Rent_INR: pending,
          Collection_Percentage: expected > 0 ? Math.round((collected / expected) * 100) : 0,
        };
      });
      return {
        title: 'Total Monthly Income & Collection Analytics',
        subtitle: `Generated on ${generatedOn} · Revenue vs Receivables Breakdown`,
        headers,
        rows,
        excelRows,
      };
    }

    case 'room_occupancy':
    default: {
      const headers = ['Room No', 'Floor', 'Category', 'Capacity', 'Occupied Beds', 'Available Beds', 'Monthly Rent (INR)', 'Status'];
      const rows = rooms.map((rm) => [
        rm.roomNumber,
        `Floor ${rm.floorNumber}`,
        rm.category,
        rm.bedCapacity,
        rm.occupiedBeds,
        rm.availableBeds,
        rm.monthlyRent,
        rm.status,
      ]);
      const excelRows = rooms.map((rm) => ({
        Room_Number: rm.roomNumber,
        Floor_Number: rm.floorNumber,
        Category: rm.category,
        Bed_Capacity: rm.bedCapacity,
        Occupied_Beds: rm.occupiedBeds,
        Available_Beds: rm.availableBeds,
        Monthly_Rent_INR: rm.monthlyRent,
        Availability_Status: rm.status,
      }));
      return {
        title: 'Room Inventory & Occupancy Report',
        subtitle: `Generated on ${generatedOn} · Boys & Girls Wing Capacity Utilization`,
        headers,
        rows,
        excelRows,
      };
    }
  }
}
