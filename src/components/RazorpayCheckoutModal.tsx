import React, { useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  CreditCard,
  Lock,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { MonthlyRent, Payment, PaymentMethod } from '../types';
import { formatINR } from '../utils/exportUtils';

interface RazorpayCheckoutModalProps {
  rent: MonthlyRent;
  upiId: string;
  allowCashDesk?: boolean;
  onClose: () => void;
  onConfirmGatewayPayment: (params: {
    payAmount: number;
    paymentMethod: PaymentMethod;
    gatewayProvider: 'Razorpay' | 'Owner Cash Desk';
    transactionId: string;
    gatewayOrderId: string;
    gatewaySignature: string;
  }) => Promise<Payment>;
  onDownloadReceipt: (payment: Payment) => void;
}

export const RazorpayCheckoutModal: React.FC<RazorpayCheckoutModalProps> = ({
  rent,
  upiId,
  allowCashDesk = false,
  onClose,
  onConfirmGatewayPayment,
  onDownloadReceipt,
}) => {
  const [payAmount, setPayAmount] = useState<number>(rent.remainingBalance);
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('UPI');
  const [upiVpa, setUpiVpa] = useState('student@okaxis');
  const [cardLast4, setCardLast4] = useState('4532 •••• •••• 8891');
  const [cardExpiry, setCardExpiry] = useState('08/29');
  const [cardCvv, setCardCvv] = useState('842');
  const [selectedBank, setSelectedBank] = useState('HDFC Bank');
  const [cashReceiptRef, setCashReceiptRef] = useState(`CASH-DESK-${Date.now().toString().slice(-5)}`);

  const [step, setStep] = useState<'form' | 'verifying' | 'success' | 'failed'>('form');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [confirmedPayment, setConfirmedPayment] = useState<Payment | null>(null);

  const previewRemainingAfterPayment = Math.max(0, rent.remainingBalance - (Number(payAmount) || 0));

  const handleAuthorizePayment = async (simulateBankDecline = false) => {
    setErrorMsg('');
    const numericAmount = Number(payAmount);
    if (!numericAmount || numericAmount <= 0 || numericAmount > rent.remainingBalance) {
      setErrorMsg(
        `Please enter a valid amount between ₹1 and your remaining balance of ${formatINR(
          rent.remainingBalance
        )}.`
      );
      return;
    }

    if (selectedMethod === 'UPI' && !upiVpa.includes('@')) {
      setErrorMsg('Please enter a valid UPI ID (e.g., mobile@upi or name@okaxis).');
      return;
    }

    setStep('verifying');

    // Simulate gateway verification handshake
    await new Promise((resolve) => setTimeout(resolve, 900));

    if (simulateBankDecline) {
      setStep('failed');
      setErrorMsg(
        'Bank authorization declined by issuing bank (ERR_GATEWAY_AUTH_DECLINED). Per Royal PG security policy, your rent ledger was NOT marked as paid.'
      );
      return;
    }

    try {
      const timestampToken = Date.now().toString(36).toUpperCase();
      const isCash = selectedMethod === 'Cash';
      const transactionId = isCash
        ? cashReceiptRef.trim() || `CASH-${timestampToken}`
        : `pay_RZP${timestampToken}`;
      const gatewayOrderId = isCash ? 'OWNER_DESK_VERIFIED' : `order_RZP${timestampToken}`;
      const gatewaySignature = isCash
        ? `desk_verified_${timestampToken.toLowerCase()}`
        : `rzp_sig_${timestampToken.toLowerCase()}_${selectedMethod.replace(/\s+/g, '').toLowerCase()}`;

      const savedPayment = await onConfirmGatewayPayment({
        payAmount: numericAmount,
        paymentMethod: selectedMethod,
        gatewayProvider: isCash ? 'Owner Cash Desk' : 'Razorpay',
        transactionId,
        gatewayOrderId,
        gatewaySignature,
      });

      setConfirmedPayment(savedPayment);
      setStep('success');
    } catch (err) {
      setStep('failed');
      setErrorMsg(err instanceof Error ? err.message : 'Payment confirmation failed.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full overflow-hidden shadow-xl">
        {/* Top Royal Blue & Gold Header */}
        <div className="bg-blue-950 text-white px-6 py-4 flex items-center justify-between border-b-2 border-amber-500">
          <div>
            <div className="text-xs text-amber-300 font-medium">
              Razorpay Secure Checkout · Royal PG Ledger
            </div>
            <h3 className="text-lg font-bold font-display">
              {rent.monthLabel} Rent · Room {rent.roomNumber}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-300 hover:text-white rounded-lg"
            aria-label="Close payment checkout"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {/* Rent Account Summary Bar */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mb-5">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
              <span>Resident: {rent.studentName}</span>
              <span>Due Date: {rent.dueDate}</span>
            </div>
            <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-200 text-sm">
              <div>
                <div className="text-xs text-slate-500">Monthly Rent</div>
                <div className="font-mono font-semibold tabular-nums text-slate-900">
                  {formatINR(rent.monthlyRent)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Already Paid</div>
                <div className="font-mono font-semibold tabular-nums text-emerald-700">
                  {formatINR(rent.amountPaid)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Pending Balance</div>
                <div className="font-mono font-bold tabular-nums text-amber-700">
                  {formatINR(rent.remainingBalance)}
                </div>
              </div>
            </div>
          </div>

          {step === 'form' && (
            <div className="space-y-5">
              {/* Amount Input (Supports full or partial payment) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Payment Amount (INR) — Full or Partial Payment Allowed
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={rent.remainingBalance}
                    value={payAmount}
                    onChange={(e) => setPayAmount(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl font-mono text-base font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-900"
                  />
                  <button
                    type="button"
                    onClick={() => setPayAmount(rent.remainingBalance)}
                    className="px-3 py-2.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl whitespace-nowrap shrink-0"
                  >
                    Full Balance
                  </button>
                </div>
                <div className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
                  Auto-Calculated Remaining Balance After Payment:{' '}
                  <strong className="text-slate-900">{formatINR(previewRemainingAfterPayment)}</strong>
                </div>
              </div>

              {/* Payment Method Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  Select Payment Option
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(
                    [
                      'UPI',
                      'Debit Card',
                      'Credit Card',
                      'Net Banking',
                      ...(allowCashDesk ? (['Cash'] as PaymentMethod[]) : []),
                    ] as PaymentMethod[]
                  ).map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setSelectedMethod(method)}
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                        selectedMethod === method
                          ? 'bg-blue-950 text-white border-blue-950'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {method === 'UPI' && <Smartphone className="w-3.5 h-3.5" />}
                      {(method === 'Debit Card' || method === 'Credit Card') && (
                        <CreditCard className="w-3.5 h-3.5" />
                      )}
                      {method === 'Net Banking' && <Building2 className="w-3.5 h-3.5" />}
                      {method === 'Cash' && <ShieldCheck className="w-3.5 h-3.5" />}
                      <span>{method}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Dynamic Method Details */}
              {selectedMethod === 'UPI' && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="text-xs text-slate-600">
                    Merchant UPI Handle: <span className="font-mono font-semibold text-slate-900">{upiId}</span>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Enter Your UPI ID (Google Pay / PhonePe / Paytm / BHIM)
                    </label>
                    <input
                      type="text"
                      value={upiVpa}
                      onChange={(e) => setUpiVpa(e.target.value)}
                      placeholder="yourname@okaxis"
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono"
                    />
                  </div>
                </div>
              )}

              {(selectedMethod === 'Credit Card' || selectedMethod === 'Debit Card') && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {selectedMethod} Number (Visa / MasterCard / RuPay)
                    </label>
                    <input
                      type="text"
                      value={cardLast4}
                      onChange={(e) => setCardLast4(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Expiry</label>
                      <input
                        type="text"
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">CVV</label>
                      <input
                        type="password"
                        maxLength={4}
                        value={cardCvv}
                        onChange={(e) => setCardCvv(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono"
                      />
                    </div>
                  </div>
                </div>
              )}

              {selectedMethod === 'Net Banking' && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Select Indian Net Banking Provider
                  </label>
                  <select
                    value={selectedBank}
                    onChange={(e) => setSelectedBank(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="HDFC Bank">HDFC Bank Retail NetBanking</option>
                    <option value="State Bank of India">State Bank of India (SBI YONO)</option>
                    <option value="ICICI Bank">ICICI Bank Infinity NetBanking</option>
                    <option value="Axis Bank">Axis Bank Internet Banking</option>
                    <option value="Kotak Mahindra Bank">Kotak Mahindra NetBanking</option>
                  </select>
                </div>
              )}

              {selectedMethod === 'Cash' && (
                <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4">
                  <label className="block text-xs font-semibold text-amber-900 mb-1">
                    Owner Cash Desk Verification Reference
                  </label>
                  <input
                    type="text"
                    value={cashReceiptRef}
                    onChange={(e) => setCashReceiptRef(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-amber-300 rounded-lg text-sm font-mono"
                  />
                  <p className="text-xs text-amber-800 mt-1.5">
                    Records an owner-verified physical cash payment and generates an official digital receipt.
                  </p>
                </div>
              )}

              {errorMsg && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="pt-2 space-y-2">
                <button
                  type="button"
                  onClick={() => handleAuthorizePayment(false)}
                  className="w-full min-h-[48px] py-3 px-4 bg-blue-950 hover:bg-blue-900 text-white font-semibold text-sm rounded-xl flex items-center justify-center gap-2 transition-colors"
                >
                  <Lock className="w-4 h-4 text-amber-400" />
                  <span>
                    Authorize &amp; Pay {formatINR(Number(payAmount) || 0)} via {selectedMethod}
                  </span>
                </button>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-slate-500">
                    Rent is only marked paid after gateway confirmation.
                  </span>
                  <button
                    type="button"
                    onClick={() => handleAuthorizePayment(true)}
                    className="text-xs text-slate-500 hover:text-red-600 underline"
                  >
                    Test Gateway Failure
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 'verifying' && (
            <div className="py-10 text-center space-y-3">
              <div className="w-10 h-10 border-3 border-blue-950 border-t-amber-500 rounded-full animate-spin mx-auto" />
              <div className="text-base font-semibold font-display text-slate-900">
                Verifying Transaction with {selectedMethod === 'Cash' ? 'Owner Desk' : 'Razorpay Gateway'}...
              </div>
              <p className="text-xs text-slate-500 max-w-xs mx-auto">
                Awaiting cryptographic payment signature before updating your monthly rent ledger.
              </p>
            </div>
          )}

          {step === 'failed' && (
            <div className="py-6 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-red-100 text-red-700 flex items-center justify-center mx-auto">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-base font-bold font-display text-slate-900">
                  Payment Not Confirmed
                </h4>
                <p className="text-xs text-slate-600 mt-1 max-w-sm mx-auto">{errorMsg}</p>
              </div>
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep('form')}
                  className="px-4 py-2.5 bg-blue-950 text-white text-xs font-semibold rounded-xl hover:bg-blue-900"
                >
                  Retry Payment
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl hover:bg-slate-200"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {step === 'success' && confirmedPayment && (
            <div className="py-4 space-y-4">
              <div className="flex items-center gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                <div>
                  <div className="text-sm font-bold">Payment Confirmed &amp; Ledger Updated</div>
                  <div className="text-xs text-emerald-700">
                    Receipt {confirmedPayment.receiptNumber} · Txn {confirmedPayment.transactionId}
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs space-y-2 font-mono tabular-nums">
                <div className="flex justify-between">
                  <span className="text-slate-500">Receipt Number:</span>
                  <span className="font-semibold text-slate-900">{confirmedPayment.receiptNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Transaction ID:</span>
                  <span className="font-semibold text-slate-900">{confirmedPayment.transactionId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Method:</span>
                  <span className="font-semibold text-slate-900">
                    {confirmedPayment.paymentMethod} ({confirmedPayment.gatewayProvider})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Amount Paid Now:</span>
                  <span className="font-bold text-emerald-700">{formatINR(confirmedPayment.amount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Timestamp:</span>
                  <span className="text-slate-800">{confirmedPayment.paymentDate}</span>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onDownloadReceipt(confirmedPayment)}
                  className="flex-1 min-h-[44px] py-2.5 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl transition-colors"
                >
                  Download Digital Receipt (PDF)
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] py-2.5 px-5 bg-blue-950 hover:bg-blue-900 text-white font-semibold text-xs rounded-xl transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
