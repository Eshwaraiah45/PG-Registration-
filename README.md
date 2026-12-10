<div align="center">

# 👑 Royal PG – Boys & Girls PG Management App

[![Android App](https://img.shields.io/badge/Platform-Android%20%7C%20Web%20%7C%20PWA-blue.svg)](https://github.com/)
[![React & Vite](https://img.shields.io/badge/Stack-React%2019%20%7C%20Vite%20%7C%20TailwindCSS-teal.svg)](https://github.com/)
[![Firebase Firestore](https://img.shields.io/badge/Database-Firebase%20Firestore-orange.svg)](https://firebase.google.com/)
[![Google Workspace APIs](https://img.shields.io/badge/Integrations-Google%20Calendar%20%7C%20Tasks%20%7C%20Forms%20%7C%20Chat-blueviolet.svg)](https://workspace.google.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

*A complete, modern, professional co-living accommodation management platform designed specifically for Boys & Girls PG owners, property managers, and resident students.*

[Explore Features](#-key-features) · [Tech Stack](#️-tech-stack) · [Getting Started](#-getting-started) · [Google Workspace Integration](#-google-workspace-integrations)

</div>

---

## 🌟 Overview

**Royal PG** is a high-performance, mobile-first co-living accommodation management app inspired by modern social media UX design. It bridges the gap between PG property administrators and resident students with real-time room tracking, automated monthly rent accounting, UPI payment gateways, operating expense ledgers, and deep Google Workspace integrations.

---

## 🚀 Key Features

### 🏢 1. Owner & Admin Portal
- **Real-Time KPI Dashboard**: Track total rooms, occupied/available beds, boys & girls wing distribution, monthly rent revenue, amount received, and pending balances with animated charts.
- **Room Management**: Manage 20+ configurable rooms (Boys & Girls wings) with dynamic bed capacities, auto-calculated available beds, and status indicators.
- **Resident Student Management**: Enroll students with room/bed allocation, security deposits, joining dates, and individual ledger tracking.
- **Monthly Rent & Payment Ledger**: Automated billing cycles, payment status tracking (Paid, Partially Paid, Pending), and digital receipt downloads.
- **Expense Management Ledger**: Track utility bills (electricity, water), maintenance costs, and staff salaries alongside rent revenue for real-time net operating profit analysis.
- **Admin Profile & Security**: Dedicated admin profile management, business identity settings, UPI ID configuration, and secure password update tools.

### 🧑‍🎓 2. Resident Student Portal
- **Personal Dashboard**: View room assignment, bed number, rent due date, and payment history.
- **Secure UPI & Gateway Payments**: Pay monthly rent online via Razorpay, UPI QR codes, or cash desk.
- **Digital Receipts**: Instantly download professional PDF payment receipts.
- **Maintenance & Complaints**: Raise and track support tickets with direct owner resolution notes.
- **Announcements & Alerts**: Stay updated with broadcast announcements and payment reminders.

---

## 🌐 Google Workspace Integrations

Royal PG integrates natively with Google Workspace APIs to supercharge property administration:
- 📅 **Google Calendar API**: Automatically syncs rent due dates, student check-in schedules, and room inspection reminders with the owner's calendar.
- ✅ **Google Tasks API**: Automatically creates actionable follow-up tasks for pending rent collections and maintenance repairs.
- 📋 **Google Forms API**: Embeds feedback and student onboarding surveys directly into the app.
- 💬 **Google Chat API**: Sends instant automated notifications and broadcast updates to owner-student collaboration spaces.

---

## 🛠️ Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Motion (v12) for smooth tab & card animations.
- **Icons & UI**: Lucide React, Recharts for analytics data visualization.
- **Backend & Database**: Firebase Firestore (Enterprise Edition with offline cache persistence).
- **Authentication**: Role-based email/mobile credential auth & Google OAuth popup sign-in.
- **Export Tools**: SheetJS (XLSX) and jsPDF for professional financial report generation.

---

## 📦 Getting Started

### Prerequisites
- Node.js (v18+)
- npm or yarn

### Installation & Running Locally

1. **Clone the repository**:
   ```bash
   git clone https://github.com/your-username/royal-pg-management-app.git
   cd royal-pg-management-app
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure environment**:
   Verify `firebase-applet-config.json` is present in the project root with your Firebase project credentials.

4. **Start development server**:
   ```bash
   npm run dev
   ```

5. **Build for production**:
   ```bash
   npm run build
   ```

---

## 📱 Screenshots & UI Preview

*Royal PG features a stunning dark navy and gold co-living theme with fluid slide/fade portal transitions, responsive mobile navigation bars, and fully scrollable dialogs optimized for all devices.*

---

## 📜 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
