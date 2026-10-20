import { jsPDF } from 'jspdf';
import toast from 'react-hot-toast';

/**
 * Universal Invoice & Payment Receipt PDF Generator for Visionary.ai
 * Generates an official, tax-compliant receipt in INR (₹) for Razorpay payments.
 */
export const generateInvoicePdf = (payment, userDetails = {}) => {
  if (!payment) {
    toast.error('No payment details provided to generate invoice');
    return;
  }

  try {
    const doc = new jsPDF({
      unit: 'pt',
      format: 'a4',
      orientation: 'portrait'
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 40;
    const maxWidth = pageWidth - margin * 2;
    let y = 45;

    // 1. Top Decorative Brand Accent
    doc.setFillColor(79, 70, 229); // Indigo-600
    doc.rect(margin, y, 4, 30, 'F');

    // 2. Company Brand
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(15, 23, 42); // Slate-900
    doc.text('Visionary.ai', margin + 12, y + 16);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139); // Slate-500
    doc.text('Next-Generation AI Intelligence Platform', margin + 12, y + 28);

    // Invoice Title on Right
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(79, 70, 229);
    doc.text('TAX INVOICE / RECEIPT', pageWidth - margin, y + 16, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    const invoiceNo = payment.receipt || `INV-${(payment.order_id || 'RZP').slice(-8).toUpperCase()}`;
    doc.text(`Invoice #: ${invoiceNo}`, pageWidth - margin, y + 28, { align: 'right' });

    y += 45;

    // Divider Line
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(1);
    doc.line(margin, y, pageWidth - margin, y);
    y += 20;

    // 3. Metadata Grid (Billed To & Order Details)
    const colWidth = (maxWidth - 20) / 2;

    // Billed To Box
    doc.setFillColor(248, 250, 252); // Slate-50
    doc.roundedRect(margin, y, colWidth, 95, 8, 8, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y, colWidth, 95, 8, 8, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text('BILLED TO', margin + 14, y + 18);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(51, 65, 85);
    const customerName = payment.user_name || userDetails.fullName || userDetails.firstName || 'Valued Creator';
    doc.text(customerName.slice(0, 36), margin + 14, y + 36);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    const customerEmail = payment.user_email || userDetails.email || 'customer@visionary.ai';
    doc.text(customerEmail.slice(0, 38), margin + 14, y + 52);
    doc.text(`Customer ID: ${(payment.user_id || 'USR').slice(0, 28)}`, margin + 14, y + 68);
    doc.text('Country: India (IN)', margin + 14, y + 84);

    // Payment Info Box
    const rightBoxX = margin + colWidth + 20;
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(rightBoxX, y, colWidth, 95, 8, 8, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(rightBoxX, y, colWidth, 95, 8, 8, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text('PAYMENT DETAILS', rightBoxX + 14, y + 18);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    const dateStr = payment.created_at ? new Date(payment.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : new Date().toLocaleDateString('en-IN');
    doc.text(`Date & Time: ${dateStr}`, rightBoxX + 14, y + 36);
    doc.text(`Payment Gateway: Razorpay (INR)`, rightBoxX + 14, y + 52);
    doc.text(`Order ID: ${(payment.order_id || 'N/A').slice(0, 32)}`, rightBoxX + 14, y + 68);
    doc.text(`Payment ID: ${(payment.payment_id || 'N/A').slice(0, 32)}`, rightBoxX + 14, y + 84);

    y += 115;

    // 4. Line Items Table Header
    doc.setFillColor(241, 245, 249); // Slate-100
    doc.roundedRect(margin, y, maxWidth, 26, 4, 4, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text('ITEM DESCRIPTION', margin + 12, y + 17);
    doc.text('CREDITS', margin + 280, y + 17, { align: 'center' });
    doc.text('QTY', margin + 360, y + 17, { align: 'center' });
    doc.text('AMOUNT (INR)', pageWidth - margin - 12, y + 17, { align: 'right' });

    y += 34;

    // 5. Line Item Row
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(payment.plan_name || 'AI Credit Package', margin + 12, y + 14);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Instant Credit Allocation - Rollover Balance (No Expiry)', margin + 12, y + 27);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(79, 70, 229);
    doc.text(`${payment.credits || 0} Credits`, margin + 280, y + 18, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text('1', margin + 360, y + 18, { align: 'center' });

    const formattedAmount = Number(payment.amount || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(`Rs. ${formattedAmount}`, pageWidth - margin - 12, y + 18, { align: 'right' });

    y += 42;
    doc.setDrawColor(241, 245, 249);
    doc.line(margin, y, pageWidth - margin, y);
    y += 15;

    // 6. Summary Totals Box (Right Aligned)
    const summaryWidth = 230;
    const summaryX = pageWidth - margin - summaryWidth;

    const subtotal = (Number(payment.amount || 0) / 1.18);
    const gst18 = Number(payment.amount || 0) - subtotal;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text('Subtotal (Net Amount):', summaryX, y);
    doc.text(`Rs. ${subtotal.toFixed(2)}`, pageWidth - margin - 12, y, { align: 'right' });
    y += 16;

    doc.text('Integrated GST (18% inclusive):', summaryX, y);
    doc.text(`Rs. ${gst18.toFixed(2)}`, pageWidth - margin - 12, y, { align: 'right' });
    y += 18;

    // Total Highlight Bar
    doc.setFillColor(238, 242, 255); // Indigo-50
    doc.roundedRect(summaryX - 10, y - 6, summaryWidth + 10, 32, 6, 6, 'F');
    doc.setDrawColor(199, 210, 254);
    doc.roundedRect(summaryX - 10, y - 6, summaryWidth + 10, 32, 6, 6, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(79, 70, 229);
    doc.text('Total Amount Paid:', summaryX, y + 14);
    doc.setFontSize(13);
    doc.text(`Rs. ${formattedAmount}`, pageWidth - margin - 12, y + 15, { align: 'right' });

    // 7. Status Stamp Box (Left side aligned with summary)
    const isCompleted = payment.status === 'completed';
    const stampY = y - 36;
    doc.setFillColor(isCompleted ? 240 : 254, isCompleted ? 253 : 243, isCompleted ? 244 : 199);
    doc.roundedRect(margin, stampY, 190, 48, 8, 8, 'F');
    doc.setDrawColor(isCompleted ? 16 : 245, isCompleted ? 185 : 158, isCompleted ? 129 : 11);
    doc.setLineWidth(1.5);
    doc.roundedRect(margin, stampY, 190, 48, 8, 8, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(isCompleted ? 5 : 180, isCompleted ? 150 : 83, isCompleted ? 105 : 9);
    doc.text(isCompleted ? '✓ PAYMENT COMPLETED' : '⏳ PAYMENT PENDING', margin + 16, stampY + 22);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`Verified via Razorpay Gateway`, margin + 16, stampY + 36);

    y += 65;

    // 8. Terms & Verification Notes
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(margin, y, pageWidth - margin, y);
    y += 18;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text('TERMS & CONDITIONS', margin, y);
    y += 12;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text('• Credits are non-refundable and carry forward without expiration until fully consumed by your account.', margin, y);
    y += 11;
    doc.text('• This electronic invoice is valid as a legal receipt of digital services rendered under GST rules in India.', margin, y);
    y += 11;
    doc.text('• For payment queries, billing support, or enterprise upgrades, reach us at support@visionary.ai.', margin, y);

    // 9. Running Footer
    const footerY = doc.internal.pageSize.getHeight() - 30;
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, footerY - 10, pageWidth - margin, footerY - 10);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text('Visionary.ai Platform • Razorpay Secured • Powered by Gemini 2.5 Flash', margin, footerY);
    doc.text(`Page 1 of 1`, pageWidth - margin, footerY, { align: 'right' });

    // 10. Save and Download PDF
    const filename = `VisionaryAI_Invoice_${invoiceNo}.pdf`;
    doc.save(filename);
    toast.success(`Downloaded ${filename}!`);
  } catch (err) {
    console.error('Invoice PDF Generation error:', err);
    toast.error('Failed to generate invoice PDF: ' + err.message);
  }
};
