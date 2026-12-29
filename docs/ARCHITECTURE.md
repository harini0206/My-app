# Visora System Architecture

## Overview

Visora follows a decoupled three-tier architecture:

1. **Client Layer**
   - **Flutter Mobile & Web (`mobile-app/`)**: Role-adaptive UI for Residents and Security Guards.
   - **React Admin Dashboard (`admin-dashboard/`)**: Web portal for Neighbourhood Administrators.
2. **API & Business Logic Layer (`backend/`)**
   - Express.js REST API (`/api/v1/*`)
   - JWT Stateless Authentication + Role-Based Access Control (`admin`, `guard`, `resident`)
   - Visitor Pass Engine (6-digit alphanumeric passcodes & QR payload validation)
   - Automated Request Validation & Centralized Error Handling
3. **Data Layer (MongoDB + Mongoose)**
   - `User`: Residents, Guards, and Admins with unit/flat numbers and block assignments.
   - `VisitorLog`: Visitor entries, purpose, vehicle number, host resident, pass code, status (`pending`, `approved`, `checked_in`, `checked_out`, `denied`, `expired`), and timestamps.
   - `Alert`: Security/gate incidents and emergency notices.

## Visitor Entry Lifecycle

1. **Pre-Approved Entry**: Resident creates a visitor pass -> System generates a unique 6-character `passCode` -> Guard verifies `passCode` at gate -> Status transitions to `checked_in` -> On exit, Guard marks `checked_out`.
2. **Walk-In Entry**: Guard logs walk-in visitor for a target unit -> Status is `pending` -> Resident (or Admin) approves/denies -> Guard completes check-in/out.
