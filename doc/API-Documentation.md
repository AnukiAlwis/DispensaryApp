# Doctor Dispensary Application API Documentation

## Overview

This document describes the REST API endpoints for the Doctor Dispensary Application. The application is a multi-tenant system that manages patient visits, prescriptions, medicine dispensing, billing, and inventory management.

### Base URL
```
http://localhost:8080
```

### Authentication
All endpoints (except tenant management) require tenant context and user authentication. The system uses multi-tenant architecture with tenant isolation.

### Common Headers
- `Content-Type: application/json`
- `X-Tenant-ID: {tenant-uuid}` (for tenant context)

---

## Bill Management API

### Create Bill
**POST** `/bills`

Creates a new bill for a visit.

**Request Body:**
```json
{
  "visitId": "550e8400-e29b-41d4-a716-446655440000"
}
```

**Response:**
```
201 Created
Location: /bills/{billId}
```
```json
"550e8400-e29b-41d4-a716-446655440000"
```

**Status Codes:**
- `201` - Bill created successfully
- `400` - Invalid request data
- `404` - Visit not found

---

### Get Bill
**GET** `/bills/{id}`

Retrieves bill details by ID.

**Path Parameters:**
- `id` (UUID) - Bill ID

**Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "visitId": "550e8400-e29b-41d4-a716-446655440001",
  "patientId": "550e8400-e29b-41d4-a716-446655440002",
  "doctorFee": 1500.00,
  "doctorDiscountPct": 0,
  "doctorFeeFinal": 1500.00,
  "medicineTotal": 2500.00,
  "pharmacyDiscountPct": 10,
  "medicineTotalFinal": 2250.00,
  "grandTotal": 3750.00,
  "status": "DUE",
  "createdAt": "2024-01-15T10:30:00",
  "updatedAt": "2024-01-15T10:30:00",
  "lineItems": []
}
```

**Status Codes:**
- `200` - Bill retrieved successfully
- `404` - Bill not found

---

### Calculate Bill
**POST** `/bills/{id}/calculate`

Calculates bill totals including doctor fees and medicine costs.

**Path Parameters:**
- `id` (UUID) - Bill ID

**Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "visitId": "550e8400-e29b-41d4-a716-446655440001",
  "patientId": "550e8400-e29b-41d4-a716-446655440002",
  "doctorFee": 1500.00,
  "doctorDiscountPct": 0,
  "doctorFeeFinal": 1500.00,
  "medicineTotal": 2500.00,
  "pharmacyDiscountPct": 10,
  "medicineTotalFinal": 2250.00,
  "grandTotal": 3750.00,
  "status": "DUE",
  "createdAt": "2024-01-15T10:30:00",
  "updatedAt": "2024-01-15T10:35:00",
  "lineItems": []
}
```

**Status Codes:**
- `200` - Bill calculated successfully
- `404` - Bill not found

---

### Update Bill Discounts
**PUT** `/bills/{id}/discounts`

Updates discount percentages for doctor fees and pharmacy items.

**Path Parameters:**
- `id` (UUID) - Bill ID

**Request Body:**
```json
{
  "doctorDiscountPct": 10,
  "pharmacyDiscountPct": 15
}
```

**Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "visitId": "550e8400-e29b-41d4-a716-446655440001",
  "patientId": "550e8400-e29b-41d4-a716-446655440002",
  "doctorFee": 1500.00,
  "doctorDiscountPct": 10,
  "doctorFeeFinal": 1350.00,
  "medicineTotal": 2500.00,
  "pharmacyDiscountPct": 15,
  "medicineTotalFinal": 2125.00,
  "grandTotal": 3475.00,
  "status": "DUE",
  "createdAt": "2024-01-15T10:30:00",
  "updatedAt": "2024-01-15T10:40:00",
  "lineItems": []
}
```

**Status Codes:**
- `200` - Discounts updated successfully
- `404` - Bill not found
- `400` - Invalid discount values

---

### Update Bill Status
**PUT** `/bills/{id}/status`

Updates the payment status of a bill.

**Path Parameters:**
- `id` (UUID) - Bill ID

**Request Body:**
```json
{
  "status": "PAID"
}
```

**Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "visitId": "550e8400-e29b-41d4-a716-446655440001",
  "patientId": "550e8400-e29b-41d4-a716-446655440002",
  "doctorFee": 1500.00,
  "doctorDiscountPct": 10,
  "doctorFeeFinal": 1350.00,
  "medicineTotal": 2500.00,
  "pharmacyDiscountPct": 15,
  "medicineTotalFinal": 2125.00,
  "grandTotal": 3475.00,
  "status": "PAID",
  "createdAt": "2024-01-15T10:30:00",
  "updatedAt": "2024-01-15T10:45:00",
  "lineItems": []
}
```

**Status Codes:**
- `200` - Status updated successfully
- `404` - Bill not found
- `400` - Invalid status value

---

### List Bills by Patient
**GET** `/bills`

Lists bills for a specific patient or retrieves a bill by prescription ID.

**Query Parameters:**
- `patientId` (UUID, optional) - Patient ID to filter bills
- `prescriptionId` (UUID, optional) - Prescription ID to lookup specific bill

**Response (when patientId provided):**
```json
[
  {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "visitId": "550e8400-e29b-41d4-a716-446655440001",
    "patientId": "550e8400-e29b-41d4-a716-446655440002",
    "doctorFee": 1500.00,
    "doctorDiscountPct": 10,
    "doctorFeeFinal": 1350.00,
    "medicineTotal": 2500.00,
    "pharmacyDiscountPct": 15,
    "medicineTotalFinal": 2125.00,
    "grandTotal": 3475.00,
    "status": "PAID",
    "createdAt": "2024-01-15T10:30:00",
    "updatedAt": "2024-01-15T10:45:00",
    "lineItems": []
  }
]
```

**Response (when prescriptionId provided):**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "visitId": "550e8400-e29b-41d4-a716-446655440001",
  "patientId": "550e8400-e29b-41d4-a716-446655440002",
  "doctorFee": 1500.00,
  "doctorDiscountPct": 10,
  "doctorFeeFinal": 1350.00,
  "medicineTotal": 2500.00,
  "pharmacyDiscountPct": 15,
  "medicineTotalFinal": 2125.00,
  "grandTotal": 3475.00,
  "status": "PAID",
  "createdAt": "2024-01-15T10:30:00",
  "updatedAt": "2024-01-15T10:45:00",
  "lineItems": []
}
```

**Status Codes:**
- `200` - Bills retrieved successfully
- `404` - Bill not found (when using prescriptionId)

---

## Dispense Management API

### Record Dispense
**POST** `/dispense`

Records medicine dispensing for a prescription.

**Request Body:**
```json
{
  "prescriptionItemId": "550e8400-e29b-41d4-a716-446655440000",
  "quantityDispensed": 10,
  "batchNumber": "BATCH001",
  "expiryDate": "2025-12-31",
  "notes": "Patient instructed to take with food"
}
```

**Response:**
```
201 Created
Location: /dispense/{dispenseId}
```
```json
"550e8400-e29b-41d4-a716-446655440000"
```

**Status Codes:**
- `201` - Dispense recorded successfully
- `400` - Invalid request data
- `404` - Prescription item not found

---

### Get Dispense
**GET** `/dispense/{id}`

Retrieves dispense details by ID.

**Path Parameters:**
- `id` (UUID) - Dispense ID

**Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "prescriptionItemId": "550e8400-e29b-41d4-a716-446655440001",
  "quantityDispensed": 10,
  "batchNumber": "BATCH001",
  "expiryDate": "2025-12-31",
  "notes": "Patient instructed to take with food",
  "dispensedAt": "2024-01-15T11:00:00",
  "dispensedBy": "550e8400-e29b-41d4-a716-446655440002"
}
```

**Status Codes:**
- `200` - Dispense retrieved successfully
- `404` - Dispense not found

---

## Distributor Management API

### Create Distributor
**POST** `/distributors`

Creates a new medicine distributor.

**Request Body:**
```json
{
  "name": "MediSupply Ltd",
  "contactPerson": "John Smith",
  "phone": "+94771234567",
  "email": "info@medisupply.com",
  "address": "123 Main St, Colombo"
}
```

**Response:**
```
201 Created
Location: /distributors/{distributorId}
```
```json
"550e8400-e29b-41d4-a716-446655440000"
```

**Status Codes:**
- `201` - Distributor created successfully
- `400` - Invalid request data

---

### List Distributors
**GET** `/distributors`

Retrieves all distributors for the tenant.

**Response:**
```json
[
  {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "name": "MediSupply Ltd",
    "contactPerson": "John Smith",
    "phone": "+94771234567",
    "email": "info@medisupply.com",
    "address": "123 Main St, Colombo",
    "createdAt": "2024-01-15T09:00:00",
    "updatedAt": "2024-01-15T09:00:00"
  }
]
```

**Status Codes:**
- `200` - Distributors retrieved successfully

---

## Medicine Management API

### Add Medicine
**POST** `/medicines`

Adds a new medicine to the inventory.

**Request Body:**
```json
{
  "name": "Paracetamol",
  "form": "Tablet",
  "strength": "500mg",
  "unitOfMeasurement": "tablet",
  "sellPrice": 5.50,
  "reorderLevel": 100,
  "quantity": 500
}
```

**Response:**
```
201 Created
Location: /medicines/{medicineId}
```
```json
"550e8400-e29b-41d4-a716-446655440000"
```

**Status Codes:**
- `201` - Medicine added successfully
- `400` - Invalid request data

---

### List Medicines
**GET** `/medicines`

Retrieves all medicines in the inventory. Supports optional stock status filtering.

**Query Parameters:**
- `stockStatus` (String, optional) - Comma-separated stock status values to filter medicines. Default: "ALL"
  - Valid values: `ALL`, `IN_STOCK`, `REORDER_NEEDED`, `UNAVAILABLE`
  - Multiple values: `IN_STOCK,REORDER_NEEDED` (comma-separated)
  - **Stock Status Definitions:**
    - `ALL`: View all medicines
    - `REORDER_NEEDED`: Quantity is less than or equal to reorder level
    - `UNAVAILABLE`: Quantity equals zero
    - `IN_STOCK`: Quantity is greater than reorder level

**Note:** The endpoint always excludes medicines with `isActive=false` from the response, regardless of the stockStatus filter.

**Response:**
```json
[
  {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "name": "Paracetamol",
    "form": "Tablet",
    "strength": "500mg",
    "unitOfMeasurement": "tablet",
    "sellPrice": 5.50,
    "reorderLevel": 100,
    "quantity": 500,
    "createdAt": "2024-01-15T09:00:00",
    "updatedAt": "2024-01-15T09:00:00"
  }
]
```

**Status Codes:**
- `200` - Medicines retrieved successfully
- `400` - Invalid stockStatus value

---

## Patient Management API

### Create Patient
**POST** `/patients`

Creates a new patient record.

**Request Body:**
```json
{
  "firstName": "John",
  "lastName": "Doe",
  "dob": "1990-05-15",
  "gender": "Male",
  "contact": "+94771234567",
  "address": "123 Main St, Colombo",
  "createdById": "550e8400-e29b-41d4-a716-446655440000"
}
```

**Response:**
```
201 Created
Location: /patients/{patientId}
```
```json
"PAT-2024-001"
```

**Status Codes:**
- `201` - Patient created successfully
- `400` - Invalid request data

---

### Get Patient
**GET** `/patients/{id}`

Retrieves patient details by ID.

**Path Parameters:**
- `id` (UUID) - Patient ID

**Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "firstName": "John",
  "lastName": "Doe",
  "dob": "1990-05-15",
  "age": "33 years",
  "gender": "Male",
  "contact": "+94771234567",
  "address": "123 Main St, Colombo",
  "createdAt": "2024-01-15T09:00:00",
  "updatedAt": "2024-01-15T09:00:00",
  "createdById": "550e8400-e29b-41d4-a716-446655440001"
}
```

**Status Codes:**
- `200` - Patient retrieved successfully
- `404` - Patient not found

---

### Update Patient
**PUT** `/patients/{id}`

Updates patient information.

**Path Parameters:**
- `id` (UUID) - Patient ID

**Request Body:**
```json
{
  "firstName": "John",
  "lastName": "Doe",
  "dob": "1990-05-15",
  "gender": "Male",
  "contact": "+94771234568",
  "address": "456 New Ave, Colombo",
  "createdById": "550e8400-e29b-41d4-a716-446655440000"
}
```

**Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "firstName": "John",
  "lastName": "Doe",
  "dob": "1990-05-15",
  "age": "33 years",
  "gender": "Male",
  "contact": "+94771234568",
  "address": "456 New Ave, Colombo",
  "createdAt": "2024-01-15T09:00:00",
  "updatedAt": "2024-01-15T10:00:00",
  "createdById": "550e8400-e29b-41d4-a716-446655440001"
}
```

**Status Codes:**
- `200` - Patient updated successfully
- `404` - Patient not found
- `400` - Invalid request data

---

### Search Patients
**GET** `/patients`

Searches patients by name or contact number.

**Query Parameters:**
- `search` (String, required) - Search term (name or contact)

**Response:**
```json
[
  {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "firstName": "John",
    "lastName": "Doe",
    "dob": "1990-05-15",
    "age": "33 years",
    "gender": "Male",
    "contact": "+94771234567",
    "address": "123 Main St, Colombo",
    "createdAt": "2024-01-15T09:00:00",
    "updatedAt": "2024-01-15T09:00:00",
    "createdById": "550e8400-e29b-41d4-a716-446655440001"
  }
]
```

**Status Codes:**
- `200` - Patients retrieved successfully

---

## Prescription Management API

### Create Prescription
**POST** `/prescriptions`

Creates a new prescription for a visit.

**Request Body:**
```json
{
  "visitId": "550e8400-e29b-41d4-a716-446655440000",
  "patientId": "550e8400-e29b-41d4-a716-446655440001"
}
```

**Response:**
```json
"550e8400-e29b-41d4-a716-446655440000"
```

**Status Codes:**
- `200` - Prescription created successfully
- `404` - Visit or patient not found
- `400` - Invalid request data

---

### Get Prescription
**GET** `/prescriptions/{id}`

Retrieves prescription details by ID.

**Path Parameters:**
- `id` (UUID) - Prescription ID

**Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "visitId": "550e8400-e29b-41d4-a716-446655440001",
  "patientId": "550e8400-e29b-41d4-a716-446655440002",
  "status": "ACTIVE",
  "createdAt": "2024-01-15T10:00:00",
  "updatedAt": "2024-01-15T10:00:00",
  "items": []
}
```

**Status Codes:**
- `200` - Prescription retrieved successfully
- `404` - Prescription not found

---

### Add Prescription Item
**POST** `/prescriptions/{id}/items`

Adds a medicine item to a prescription.

**Path Parameters:**
- `id` (UUID) - Prescription ID

**Request Body:**
```json
{
  "medicineId": "550e8400-e29b-41d4-a716-446655440000",
  "dosage": "1 tablet",
  "frequency": "twice daily",
  "duration": "7 days",
  "instructions": "Take after meals",
  "quantity": 14
}
```

**Response:**
```json
"550e8400-e29b-41d4-a716-446655440000"
```

**Status Codes:**
- `200` - Prescription item added successfully
- `404` - Prescription or medicine not found
- `400` - Invalid request data

---

### Get Prescription Items
**GET** `/prescriptions/{id}/items`

Retrieves all items in a prescription.

**Path Parameters:**
- `id` (UUID) - Prescription ID

**Response:**
```json
[
  {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "prescriptionId": "550e8400-e29b-41d4-a716-446655440001",
    "medicineId": "550e8400-e29b-41d4-a716-446655440002",
    "medicineName": "Paracetamol",
    "dosage": "1 tablet",
    "frequency": "twice daily",
    "duration": "7 days",
    "instructions": "Take after meals",
    "quantity": 14,
    "createdAt": "2024-01-15T10:00:00"
  }
]
```

**Status Codes:**
- `200` - Prescription items retrieved successfully
- `404` - Prescription not found

---

### Update Prescription Status
**PUT** `/prescriptions/{id}/status`

Updates the status of a prescription.

**Path Parameters:**
- `id` (UUID) - Prescription ID

**Request Body:**
```json
{
  "status": "DISPENSED"
}
```

**Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "visitId": "550e8400-e29b-41d4-a716-446655440001",
  "patientId": "550e8400-e29b-41d4-a716-446655440002",
  "status": "DISPENSED",
  "createdAt": "2024-01-15T10:00:00",
  "updatedAt": "2024-01-15T11:00:00",
  "items": []
}
```

**Status Codes:**
- `200` - Status updated successfully
- `404` - Prescription not found
- `400` - Invalid status value

---

### Get Prescription by VisitId
**GET** `/prescriptions`

Retrieves prescription details by visit ID.

**Query Parameters:**
- `visitId` (UUID, required) - Visit ID to lookup prescription

**Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "visitId": "550e8400-e29b-41d4-a716-446655440001",
  "patientId": "550e8400-e29b-41d4-a716-446655440002",
  "status": "ACTIVE",
  "createdAt": "2024-01-15T10:00:00",
  "updatedAt": "2024-01-15T10:00:00",
  "items": []
}
```

**Status Codes:**
- `200` - Prescription retrieved successfully
- `404` - Prescription not found

---

### Get Current Serving Prescription
**GET** `/prescriptions/current-serving`

Retrieves the oldest ISSUED prescription for today (current serving).

**Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "patientName": "John Doe",
  "patientPhone": "+94771234567",
  "doctorName": "Dr. Smith",
  "issuedAt": "2024-01-15T10:30:00"
}
```

**Status Codes:**
- `200` - Current serving prescription retrieved successfully
- `204` - No current serving prescription exists

---

### Get Up Next Prescriptions
**GET** `/prescriptions/up-next`

Retrieves all remaining ISSUED prescriptions for today (excluding current serving), oldest first.

**Response:**
```json
[
  {
    "id": "550e8400-e29b-41d4-a716-446655440001",
    "patientName": "Jane Smith",
    "patientPhone": "+94771234568",
    "doctorName": "Dr. Johnson",
    "issuedAt": "2024-01-15T11:00:00"
  },
  {
    "id": "550e8400-e29b-41d4-a716-446655440002",
    "patientName": "Bob Wilson",
    "patientPhone": "+94771234569",
    "doctorName": "Dr. Smith",
    "issuedAt": "2024-01-15T11:30:00"
  }
]
```

**Status Codes:**
- `200` - Up next prescriptions retrieved successfully

---

### Get Prescription Medicines
**GET** `/prescriptions/{id}/medicines`

Retrieves medicines for a prescription, sorted by frequency (highest to lowest) then quantity (highest to lowest).

**Path Parameters:**
- `id` (UUID) - Prescription ID

**Response:**
```json
[
  {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "medicineName": "Paracetamol",
    "strength": "500mg",
    "dose": "1 tablet",
    "frequency": "3x/day",
    "quantity": 30,
    "currentStock": 100
  },
  {
    "id": "550e8400-e29b-41d4-a716-446655440001",
    "medicineName": "Amoxicillin",
    "strength": "250mg",
    "dose": "1 capsule",
    "frequency": "2x/day",
    "quantity": 14,
    "currentStock": 50
  }
]
```

**Status Codes:**
- `200` - Prescription medicines retrieved successfully
- `404` - Prescription not found

---

## Queue Management API

### Create Queue Entry (blocked)
**POST** `/queue`

A queue entry is never created on its own. Booking a patient with **POST** `/visits` creates the visit and its queue entry together.

**Response:**
```
410 Gone
```
```json
{ "error": "Use POST /visits" }
```

---

### Check-in Patient
**PATCH** `/queue/{id}/check-in`

Marks a patient as checked-in for consultation.

**Required Permission:** `QUEUE_CHECKIN`

**Path Parameters:**
- `id` (UUID) - Queue entry ID

**Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "patientId": "550e8400-e29b-41d4-a716-446655440001",
  "doctorId": "550e8400-e29b-41d4-a716-446655440002",
  "visitType": "CONSULTATION",
  "priority": "NORMAL",
  "status": "CHECKED_IN",
  "queueNumber": 1,
  "createdAt": "2024-01-15T09:00:00",
  "updatedAt": "2024-01-15T09:15:00"
}
```

**Status Codes:**
- `200` - Patient checked-in successfully
- `404` - Queue entry not found
- `403` - User lacks QUEUE_CHECKIN permission

---

### Start Consultation
**PATCH** `/queue/{id}/start`

Starts the consultation in one step: the queue entry becomes `IN_PROGRESS`, and the prescription and bill of the entry's own visit are found or created. Calling it again on an entry that is already `IN_PROGRESS` returns the same ids and creates nothing (safe to retry).

**Required Permission:** `QUEUE_MANAGE`

**Path Parameters:**
- `id` (UUID) - Queue entry ID

**Response:** the queue entry, plus the ids of its visit, prescription and bill
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "patientId": "550e8400-e29b-41d4-a716-446655440001",
  "doctorId": "550e8400-e29b-41d4-a716-446655440002",
  "status": "IN_PROGRESS",
  "queueNumber": 1,
  "queueDate": "2026-12-29",
  "inProgressAt": "2026-12-29T09:30:00",
  "visitId": "550e8400-e29b-41d4-a716-446655440010",
  "prescriptionId": "550e8400-e29b-41d4-a716-446655440011",
  "billId": "550e8400-e29b-41d4-a716-446655440012"
}
```

**Status Codes:**
- `200` - Consultation started (or was already started)
- `400` - "This queue entry has no visit" (an entry made before visits and queue entries were linked), or the entry is not checked in
- `404` - Queue entry not found

---

### Serve Queue Entry
**PATCH** `/queue/{id}/serve`

Marks the queue entry `SERVED`. Normally not needed: completing the consultation (**POST** `/visits/{visitId}/consultation/complete`) closes the visit and serves its queue entry in the same step. Serving an entry that is already `SERVED` returns it unchanged.

**Required Permission:** `QUEUE_MANAGE`

**Path Parameters:**
- `id` (UUID) - Queue entry ID

**Status Codes:**
- `200` - Entry served (or already served)
- `400` - Entry is not in progress
- `404` - Queue entry not found

---

### Mark No Show
**PATCH** `/queue/{id}/no-show`

Marks a patient as no-show. The entry's visit, if still `OPEN`, becomes `CANCELLED` and its consultation draft is abandoned.

**Path Parameters:**
- `id` (UUID) - Queue entry ID

**Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "patientId": "550e8400-e29b-41d4-a716-446655440001",
  "doctorId": "550e8400-e29b-41d4-a716-446655440002",
  "visitType": "CONSULTATION",
  "priority": "NORMAL",
  "status": "NO_SHOW",
  "queueNumber": 1,
  "createdAt": "2024-01-15T09:00:00",
  "updatedAt": "2024-01-15T09:45:00"
}
```

**Status Codes:**
- `200` - Patient marked as no-show successfully
- `404` - Queue entry not found

---

### Remove from Queue
**PATCH** `/queue/{id}/remove`

Removes a patient from the queue. The entry's visit, if still `OPEN`, becomes `CANCELLED` and its consultation draft is abandoned.

**Path Parameters:**
- `id` (UUID) - Queue entry ID

**Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "patientId": "550e8400-e29b-41d4-a716-446655440001",
  "doctorId": "550e8400-e29b-41d4-a716-446655440002",
  "visitType": "CONSULTATION",
  "priority": "NORMAL",
  "status": "REMOVED",
  "queueNumber": 1,
  "createdAt": "2024-01-15T09:00:00",
  "updatedAt": "2024-01-15T09:20:00"
}
```

**Status Codes:**
- `200` - Patient removed from queue successfully
- `404` - Queue entry not found

---

### Get Doctor Queue
**GET** `/queue`

Retrieves the current queue for a specific doctor.

**Query Parameters:**
- `doctorId` (String, required) - Doctor ID

**Response:**
```json
[
  {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "patientId": "550e8400-e29b-41d4-a716-446655440001",
    "doctorId": "550e8400-e29b-41d4-a716-446655440002",
    "visitType": "CONSULTATION",
    "priority": "NORMAL",
    "status": "WAITING",
    "queueNumber": 1,
    "createdAt": "2024-01-15T09:00:00",
    "updatedAt": "2024-01-15T09:00:00"
  }
]
```

**Status Codes:**
- `200` - Doctor queue retrieved successfully

---

### Search Queue by Patient
**GET** `/queue/search`

Searches queue entries by patient name or phone number for today's date.

**Query Parameters:**
- `searchTerm` (String, required) - Search term (patient name or phone)

**Response:**
```json
[
  {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "patientId": "550e8400-e29b-41d4-a716-446655440001",
    "doctorId": "550e8400-e29b-41d4-a716-446655440002",
    "visitType": "CONSULTATION",
    "priority": "NORMAL",
    "status": "WAITING",
    "queueNumber": 1,
    "createdAt": "2024-01-15T09:00:00",
    "updatedAt": "2024-01-15T09:00:00"
  }
]
```

**Status Codes:**
- `200` - Queue search completed successfully

---

### Get Queue Entry by ID
**GET** `/queue/{id}`

Retrieves a specific queue entry by ID.

**Path Parameters:**
- `id` (UUID) - Queue entry ID

**Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "patientId": "550e8400-e29b-41d4-a716-446655440001",
  "doctorId": "550e8400-e29b-41d4-a716-446655440002",
  "visitType": "CONSULTATION",
  "priority": "NORMAL",
  "status": "WAITING",
  "queueNumber": 1,
  "createdAt": "2024-01-15T09:00:00",
  "updatedAt": "2024-01-15T09:00:00"
}
```

**Status Codes:**
- `200` - Queue entry retrieved successfully
- `404` - Queue entry not found

---

## Role Management API

### List Roles
**GET** `/roles`

Retrieves all roles (both system and tenant-specific).

**Response:**
```json
[
  {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "name": "ADMIN",
    "isSystem": true,
    "permissions": [
      {
        "id": "550e8400-e29b-41d4-a716-446655440001",
        "code": "USER_MANAGE",
        "description": "Manage users"
      }
    ]
  }
]
```

**Status Codes:**
- `200` - Roles retrieved successfully

---

### Create Custom Role
**POST** `/roles`

Creates a new custom role for the tenant.

**Request Body:**
```json
{
  "name": "CUSTOM_ROLE",
  "permissionCodes": ["PATIENT_VIEW", "PATIENT_EDIT"]
}
```

**Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "name": "CUSTOM_ROLE",
  "isSystem": false,
  "permissions": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440001",
      "code": "PATIENT_VIEW",
      "description": "View patients"
    }
  ]
}
```

**Status Codes:**
- `200` - Role created successfully
- `400` - Invalid request data

---

### Update Custom Role
**PUT** `/roles/{id}`

Updates an existing custom role.

**Path Parameters:**
- `id` (UUID) - Role ID

**Request Body:**
```json
{
  "name": "CUSTOM_ROLE_UPDATED",
  "permissionCodes": ["PATIENT_VIEW", "VISIT_VIEW"]
}
```

**Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "name": "CUSTOM_ROLE_UPDATED",
  "isSystem": false,
  "permissions": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440001",
      "code": "PATIENT_VIEW",
      "description": "View patients"
    }
  ]
}
```

**Status Codes:**
- `200` - Role updated successfully
- `404` - Role not found
- `400` - Invalid request data

---

### Delete Role
**DELETE** `/roles/{id}`

Deletes a custom role.

**Path Parameters:**
- `id` (UUID) - Role ID

**Status Codes:**
- `204` - Role deleted successfully
- `404` - Role not found

---

### Attach Permissions to Role
**POST** `/roles/{id}/permissions`

Attaches permissions to a role.

**Path Parameters:**
- `id` (UUID) - Role ID

**Request Body:**
```json
{
  "permissionCodes": ["PATIENT_EDIT", "VISIT_EDIT"]
}
```

**Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "name": "CUSTOM_ROLE",
  "isSystem": false,
  "permissions": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440001",
      "code": "PATIENT_EDIT",
      "description": "Edit patients"
    }
  ]
}
```

**Status Codes:**
- `200` - Permissions attached successfully
- `404` - Role not found
- `400` - Invalid request data

---

### Detach Permissions from Role
**DELETE** `/roles/{id}/permissions`

Detaches permissions from a role.

**Path Parameters:**
- `id` (UUID) - Role ID

**Request Body:**
```json
{
  "permissionCodes": ["PATIENT_EDIT"]
}
```

**Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "name": "CUSTOM_ROLE",
  "isSystem": false,
  "permissions": []
}
```

**Status Codes:**
- `200` - Permissions detached successfully
- `404` - Role not found
- `400` - Invalid request data

---

### List Permissions
**GET** `/roles/permissions`

Retrieves all available permissions in the system.

**Response:**
```json
[
  {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "code": "PATIENT_VIEW",
    "description": "View patients"
  },
  {
    "id": "550e8400-e29b-41d4-a716-446655440001",
    "code": "PATIENT_EDIT",
    "description": "Edit patients"
  }
]
```

**Status Codes:**
- `200` - Permissions retrieved successfully

---

### Assign Role to User
**POST** `/roles/users/{userId}/roles/{roleId}`

Assigns a role to a user.

**Path Parameters:**
- `userId` (UUID) - User ID
- `roleId` (UUID) - Role ID

**Status Codes:**
- `204` - Role assigned successfully
- `404` - User or role not found

---

### Unassign Role from User
**DELETE** `/roles/users/{userId}/roles/{roleId}`

Unassigns a role from a user.

**Path Parameters:**
- `userId` (UUID) - User ID
- `roleId` (UUID) - Role ID

**Status Codes:**
- `204` - Role unassigned successfully
- `404` - User or role not found

---

## Supply Management API

### Create Supply
**POST** `/supplies`

Creates a new medicine supply record.

**Request Body:**
```json
{
  "distributorId": "550e8400-e29b-41d4-a716-446655440000",
  "invoiceNumber": "INV-2024-001",
  "supplyDate": "2024-01-15",
  "notes": "Regular monthly supply"
}
```

**Response:**
```
201 Created
Location: /supplies/{supplyId}
```
```json
"550e8400-e29b-41d4-a716-446655440000"
```

**Status Codes:**
- `201` - Supply created successfully
- `400` - Invalid request data

---

### Add Stock Batches
**POST** `/supplies/{supplyId}/stock-batches`

Adds stock batches to a supply record.

**Path Parameters:**
- `supplyId` (UUID) - Supply ID

**Request Body:**
```json
[
  {
    "medicineId": "550e8400-e29b-41d4-a716-446655440000",
    "batchNumber": "BATCH001",
    "expiryDate": "2025-12-31",
    "quantity": 100,
    "unitCost": 3.50
  }
]
```

**Response:**
```json
[
  "550e8400-e29b-41d4-a716-446655440000"
]
```

**Status Codes:**
- `200` - Stock batches added successfully
- `404` - Supply not found
- `400` - Invalid request data

---

### Get Supply
**GET** `/supplies/{id}`

Retrieves supply details by ID.

**Path Parameters:**
- `id` (UUID) - Supply ID

**Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "distributorId": "550e8400-e29b-41d4-a716-446655440001",
  "distributorName": "MediSupply Ltd",
  "invoiceNumber": "INV-2024-001",
  "supplyDate": "2024-01-15",
  "notes": "Regular monthly supply",
  "createdAt": "2024-01-15T08:00:00",
  "updatedAt": "2024-01-15T08:00:00",
  "stockBatches": []
}
```

**Status Codes:**
- `200` - Supply retrieved successfully
- `404` - Supply not found

---

### List Supplies
**GET** `/supplies`

Lists supplies with optional distributor filtering.

**Query Parameters:**
- `distributorId` (UUID, optional) - Filter by distributor

**Response:**
```json
[
  {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "distributorId": "550e8400-e29b-41d4-a716-446655440001",
    "distributorName": "MediSupply Ltd",
    "invoiceNumber": "INV-2024-001",
    "supplyDate": "2024-01-15",
    "notes": "Regular monthly supply",
    "createdAt": "2024-01-15T08:00:00",
    "updatedAt": "2024-01-15T08:00:00",
    "stockBatches": []
  }
]
```

**Status Codes:**
- `200` - Supplies retrieved successfully

---

## Tenant Management API

### Create Tenant
**POST** `/tenants`

Creates a new tenant (multi-tenant system setup).

**Query Parameters:**
- `name` (String, required) - Tenant name
- `code` (String, required) - Tenant code

**Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "name": "City Hospital",
  "code": "CITY-HOSP-001",
  "createdAt": "2024-01-15T08:00:00"
}
```

**Status Codes:**
- `200` - Tenant created successfully
- `400` - Invalid request data

---

### List Tenants
**GET** `/tenants`

Retrieves all tenants in the system.

**Response:**
```json
[
  {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "name": "City Hospital",
    "code": "CITY-HOSP-001",
    "createdAt": "2024-01-15T08:00:00"
  }
]
```

**Status Codes:**
- `200` - Tenants retrieved successfully

---

## User Management API

### Create User
**POST** `/users`

Creates a new user account. Requires `USER_MANAGE`.

The admin never chooses the password: the system makes a random 12-character temporary password, stores only its hash, and returns it **once** in `temporaryPassword`. The user must change it at first login. A `password` field in the request is ignored.

**Request Body:** (`roles` are role objects: `id` links the role, `name` drives the doctor-charge rule; `doctorCharge` is required, 100 to 3000, only for DOCTOR)
```json
{
  "username": "johndoe",
  "email": "john.doe@hospital.com",
  "fullName": "John Doe",
  "phone": "+94771234567",
  "roles": [{ "id": "2ba7e28f-cad2-41b0-a252-878dd11f294e", "name": "DOCTOR" }],
  "displayPosition": "DOCTOR",
  "doctorCharge": 1500.00
}
```

**Response:**
```
201 Created
Location: /users/{userId}
```
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "username": "johndoe",
  "fullName": "John Doe",
  "email": "john.doe@hospital.com",
  "phone": "+94771234567",
  "roles": ["DOCTOR"],
  "permissions": ["PATIENT_VIEW", "VISIT_EDIT"],
  "displayPosition": "DOCTOR",
  "doctorCharge": 1500.00,
  "tenantId": "550e8400-e29b-41d4-a716-446655440001",
  "createdAt": "2024-01-15T08:00:00",
  "updatedAt": "2024-01-15T08:00:00",
  "isActive": true,
  "mustChangePassword": true,
  "temporaryPassword": "Xy7#kPq2mN4z"
}
```

**Status Codes:**
- `201` - User created successfully
- `400` - Invalid request data
- `409` - Username already exists for this tenant

---

### Get User
**GET** `/users/{id}`

Retrieves user details by ID.

**Path Parameters:**
- `id` (UUID) - User ID

**Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "username": "johndoe",
  "fullName": "John Doe",
  "email": "john.doe@hospital.com",
  "phone": "+94771234567",
  "roles": ["DOCTOR"],
  "permissions": ["PATIENT_VIEW", "VISIT_EDIT"],
  "displayPosition": "DOCTOR",
  "doctorCharge": 1500.00,
  "tenantId": "550e8400-e29b-41d4-a716-446655440001",
  "createdAt": "2024-01-15T08:00:00",
  "updatedAt": "2024-01-15T08:00:00"
}
```

**Status Codes:**
- `200` - User retrieved successfully
- `404` - User not found

---

### Update User
**PUT** `/users/{id}`

Updates user information.

**Path Parameters:**
- `id` (UUID) - User ID

**Note:** Username cannot be updated after creation.

**Request Body:**
```json
{
  "email": "john.doe@hospital.com",
  "fullName": "John Smith",
  "phone": "+94771234568",
  "roles": ["DOCTOR"],
  "displayPosition": "DOCTOR",
  "doctorCharge": 1500.00
}
```

**Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "username": "johndoe",
  "fullName": "John Smith",
  "email": "john.doe@hospital.com",
  "phone": "+94771234568",
  "roles": ["DOCTOR"],
  "permissions": ["PATIENT_VIEW", "VISIT_EDIT"],
  "displayPosition": "DOCTOR",
  "doctorCharge": 1500.00,
  "tenantId": "550e8400-e29b-41d4-a716-446655440001",
  "createdAt": "2024-01-15T08:00:00",
  "updatedAt": "2024-01-15T09:00:00"
}
```

**Status Codes:**
- `200` - User updated successfully
- `404` - User not found
- `400` - Invalid request data

---

### Reset Password
**POST** `/users/{id}/reset-password`

Requires `USER_MANAGE`. Gives the user a new temporary password (returned once), forces a change at next login, signs the user out everywhere, and records who reset it and when (shown to the user on the Change password page). A user of another clinic answers 404.

**Response:**
```json
{ "temporaryPassword": "Hq4!mZ8wPa2r" }
```

**Status Codes:**
- `200` - Password reset
- `404` - User not found

---

### Deactivate / Activate User
**PATCH** `/users/{id}/deactivate` and **PATCH** `/users/{id}/activate`

Requires `USER_MANAGE`. Deactivate stops the user logging in (`401 "User account is disabled"`) and signs them out: refresh tokens stop working now, the current access token ends within 10 minutes. An admin cannot deactivate their own account. A user of another clinic answers 404.

**Response:** the user (same shape as Get User) with the new `isActive`.

**Status Codes:**
- `200` - Done
- `400` - "You cannot deactivate your own account"
- `404` - User not found

---

### List Users
**GET** `/users`

Retrieves all users with optional role filtering. Every user response (get, update, list) also has `isActive` and `mustChangePassword`; only the create response has `temporaryPassword`.

**Query Parameters:**
- `roles` (Array, optional) - Filter by user roles

**Response:**
```json
[
  {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "username": "johndoe",
    "fullName": "John Doe",
    "email": "john.doe@hospital.com",
    "phone": "+94771234567",
    "roles": ["DOCTOR"],
    "permissions": ["PATIENT_VIEW", "VISIT_EDIT"],
    "displayPosition": "DOCTOR",
    "doctorCharge": 1500.00,
    "tenantId": "550e8400-e29b-41d4-a716-446655440001",
    "createdAt": "2024-01-15T08:00:00",
    "updatedAt": "2024-01-15T08:00:00"
  }
]
```

**Status Codes:**
- `200` - Users retrieved successfully

---

## Summary API

### Get Today's Summary
**GET** `/summary/today`

Retrieves the daily summary for the current user (doctor) for today's date.

**Response:**
```json
{
  "date": "2024-01-15",
  "totalPatients": 15,
  "totalRevenue": 22500.00,
  "totalDiscounts": 1500.00,
  "completedVisits": 12,
  "pendingVisits": 3
}
```

**Status Codes:**
- `200` - Summary retrieved successfully

---

## Visit Management API

### Book a Visit
**POST** `/visits`

Books a patient for today: creates the queue entry (status `BOOKED`, next queue number for the doctor) and the visit (status `OPEN`, doctor fee from the doctor's charge) together, linked, in one transaction. If anything fails, nothing is saved.

**Required Permission:** `VISIT_BOOK`

**Request Body:**
```json
{
  "patientId": "550e8400-e29b-41d4-a716-446655440000",
  "doctorId": "550e8400-e29b-41d4-a716-446655440001"
}
```

**Response:**
```
201 Created
Location: /visits/{visitId}
```
```json
{
  "visitId": "550e8400-e29b-41d4-a716-446655440010",
  "queueId": "550e8400-e29b-41d4-a716-446655440020",
  "queueNumber": 3
}
```

**Status Codes:**
- `201` - Booked
- `400` - "Not a doctor" (the chosen user has no `DOCTOR` role), or invalid request data
- `403` - User lacks `VISIT_BOOK`
- `404` - Patient or doctor not found (also for another clinic's patient or doctor)
- `409` - "Patient already in queue for this doctor today" (an earlier entry is still booked, waiting or in progress)

---

### Get Visit
**GET** `/visits/{id}`

Retrieves visit details by ID.

**Path Parameters:**
- `id` (UUID) - Visit ID

**Response:** (`queueEntryId`, `queueNumber` and `queueStatus` come from the visit's queue entry; they are `null` for an older visit that has no queue entry. The same three fields are on every visit returned by **PUT** `/visits/{id}/status` and **GET** `/visits`.)
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "patientId": "550e8400-e29b-41d4-a716-446655440001",
  "doctorId": "550e8400-e29b-41d4-a716-446655440002",
  "queueEntryId": "550e8400-e29b-41d4-a716-446655440020",
  "queueNumber": 3,
  "queueStatus": "CHECKED_IN_WAITING",
  "visitType": "CONSULTATION",
  "status": "ACTIVE",
  "chiefComplaint": "Headache and fever",
  "notes": "Patient reports symptoms for 3 days",
  "createdAt": "2024-01-15T10:00:00",
  "updatedAt": "2024-01-15T10:00:00"
}
```

**Status Codes:**
- `200` - Visit retrieved successfully
- `404` - Visit not found

---

### Update Visit Status
**PUT** `/visits/{id}/status`

Updates the status of a visit. Cancelling a visit also removes its queue entry if it is still `BOOKED` or `CHECKED_IN_WAITING`; cancelling is refused while the queue entry is `IN_PROGRESS` ("Consultation in progress; finish or abandon it first", 400).

**Path Parameters:**
- `id` (UUID) - Visit ID

**Query Parameters:**
- `status` (String, required) - New status value

**Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "patientId": "550e8400-e29b-41d4-a716-446655440001",
  "doctorId": "550e8400-e29b-41d4-a716-446655440002",
  "visitType": "CONSULTATION",
  "status": "COMPLETED",
  "chiefComplaint": "Headache and fever",
  "notes": "Patient reports symptoms for 3 days",
  "createdAt": "2024-01-15T10:00:00",
  "updatedAt": "2024-01-15T11:00:00"
}
```

**Status Codes:**
- `200` - Status updated successfully
- `404` - Visit not found
- `400` - Invalid status value

---

### List Visits
**GET** `/visits`

Lists visits with optional patient filtering.

**Query Parameters:**
- `patientId` (UUID, optional) - Filter by patient

**Response:**
```json
[
  {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "patientId": "550e8400-e29b-41d4-a716-446655440001",
    "doctorId": "550e8400-e29b-41d4-a716-446655440002",
    "visitType": "CONSULTATION",
    "status": "COMPLETED",
    "chiefComplaint": "Headache and fever",
    "notes": "Patient reports symptoms for 3 days",
    "createdAt": "2024-01-15T10:00:00",
    "updatedAt": "2024-01-15T11:00:00"
  }
]
```

**Status Codes:**
- `200` - Visits retrieved successfully

---

## Visit Notes API

### Add Visit Note
**POST** `/visits/{visitId}/notes`

Adds a clinical note to a visit.

**Path Parameters:**
- `visitId` (UUID) - Visit ID

**Request Body:**
```json
{
  "note": "Patient prescribed paracetamol for fever. Advised rest and hydration."
}
```

**Response:**
```
200 OK
```
```json
"550e8400-e29b-41d4-a716-446655440000"
```

**Status Codes:**
- `200` - Note added successfully
- `404` - Visit not found
- `400` - Invalid request data

---

### Get Visit Notes
**GET** `/visits/{visitId}/notes`

Retrieves all notes for a visit.

**Path Parameters:**
- `visitId` (UUID) - Visit ID

**Response:**
```json
[
  {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "visitId": "550e8400-e29b-41d4-a716-446655440001",
    "note": "Patient prescribed paracetamol for fever. Advised rest and hydration.",
    "createdBy": "550e8400-e29b-41d4-a716-446655440002",
    "createdAt": "2024-01-15T10:30:00"
  }
]
```

**Status Codes:**
- `200` - Visit notes retrieved successfully
- `404` - Visit not found

---

## Common Error Responses

### 400 Bad Request
```json
{
  "timestamp": "2024-01-15T10:30:00",
  "status": 400,
  "error": "Bad Request",
  "message": "Validation failed for object 'request'. Field 'name' must not be blank.",
  "path": "/patients"
}
```

### 404 Not Found
```json
{
  "timestamp": "2024-01-15T10:30:00",
  "status": 404,
  "error": "Not Found",
  "message": "Patient not found with id: 550e8400-e29b-41d4-a716-446655440000",
  "path": "/patients/550e8400-e29b-41d4-a716-446655440000"
}
```

### 500 Internal Server Error
```json
{
  "timestamp": "2024-01-15T10:30:00",
  "status": 500,
  "error": "Internal Server Error",
  "message": "Unexpected error occurred while processing request",
  "path": "/patients"
}
```

---

## Data Types and Formats

### UUID Format
All UUID fields follow the standard format: `550e8400-e29b-41d4-a716-446655440000`

### Date/Time Formats
- **Date**: `YYYY-MM-DD` (e.g., `2024-01-15`)
- **Date/Time**: `YYYY-MM-DDTHH:mm:ss` (e.g., `2024-01-15T10:30:00`)

### Phone Number Format
Sri Lankan phone numbers in formats:
- `+94XXXXXXXXX` (international format)
- `0XXXXXXXXX` (local format)

### Currency
All monetary values use decimal format with 2 decimal places (e.g., `1500.00`)

---

## Status Values

### Bill Status
- `DUE` - Payment pending
- `PAID` - Payment completed
- `VOID` - Bill cancelled

### Prescription Status
- `ACTIVE` - Prescription is active
- `DISPENSED` - Medicines dispensed
- `CANCELLED` - Prescription cancelled

### Queue Status
- `WAITING` - Patient in queue
- `CHECKED_IN` - Patient arrived
- `IN_PROGRESS` - Consultation in progress
- `COMPLETED` - Consultation completed
- `NO_SHOW` - Patient missed appointment
- `REMOVED` - Removed from queue

### Visit Status
- `ACTIVE` - Visit in progress
- `COMPLETED` - Visit completed
- `CANCELLED` - Visit cancelled

### User Roles
- `ADMIN` - System administrator
- `DOCTOR` - Medical practitioner
- `PHARMACIST` - Pharmacy staff
- `RECEPTIONIST` - Front desk staff
- `NURSE` - Nursing staff

**Note:** Role management is handled through the Role Management API. See the Role Management API section for creating custom roles and managing role permissions.

---

## Clinical Terms API

Per-clinic word lists used for suggestions while typing clinical notes: `SYMPTOM` (Presenting complaint, Examination findings) and `DISEASE` (Working diagnosis, History Summary). Every request is scoped to the caller's tenant; another clinic's word is answered as `404`.

### List Terms
**GET** `/clinical-terms?category=SYMPTOM`

`category` is optional (`SYMPTOM` or `DISEASE`); without it both lists are returned. Sorted A–Z.

**Required Permission:** `CONSULT_VIEW`, `PATIENT_VIEW` or `CLINICAL_TERMS_MANAGE`

**Response:**
```json
[
  {
    "id": "3012c78d-c5ae-4246-b817-e2cc0ba02251",
    "category": "SYMPTOM",
    "term": "Headache",
    "createdByName": "Dr. John Doe",
    "createdAt": "2026-12-21T12:20:05",
    "updatedByName": null,
    "updatedAt": null
  }
]
```
`createdByName` is `null` for words from the starter list.

### Add Term
**POST** `/clinical-terms` — **Required Permission:** `CLINICAL_TERMS_MANAGE`

```json
{ "category": "SYMPTOM", "term": "Night sweats" }
```
The word is trimmed (1–255 characters). Responses: `201` with the term; `400` for a blank or too long word; `409` `{"error": "'headache' is already in the list"}` when the list already has it (case-insensitive).

### Add Many Terms
**POST** `/clinical-terms/bulk` — **Required Permission:** `CLINICAL_TERMS_MANAGE`

```json
{ "category": "DISEASE", "terms": ["Scabies", "", "scabies", "Asthma"] }
```
At most 2000 lines. Blank, too long and duplicate lines (including repeats within the request) are skipped, not rejected.

**Response (200):**
```json
{ "added": [ { "term": "Scabies", "...": "..." } ], "skippedCount": 3, "skipped": ["scabies", "Asthma"] }
```

### Edit Term
**PUT** `/clinical-terms/{id}` — **Required Permission:** `CLINICAL_TERMS_MANAGE`

```json
{ "term": "Diabetes mellitus" }
```
Responses: `200` with the term; `409` if another word in the same list already has that text; `404` for an unknown id. Changing only the letter case of the same word is allowed. Text already saved in consultations and patient records is not changed.

### Delete Term
**DELETE** `/clinical-terms/{id}` — **Required Permission:** `CLINICAL_TERMS_MANAGE`

`204` on success, `404` for an unknown id. The word is no longer suggested; saved notes are not changed.

---

## Dashboards API

Read-only figures for the Dashboard page. **My day** (`/dashboard/doctor/*`) always uses the signed-in doctor and never takes a doctor id. **Clinic** (`/dashboard/owner/*`) covers the whole clinic. Every figure is limited to the caller's clinic. Users without the permission get `403`; an unknown `period` or `status` gets `400`.

**Required Permission:** `DASHBOARD_DOCTOR_VIEW` for `/dashboard/doctor/*`, `DASHBOARD_OWNER_VIEW` for `/dashboard/owner/*`

### Periods
`period` is `today` (default), `this-week`, `this-month` or `last-month`. Weeks start on Monday. Today, This week and This month run up to now and are compared with the same part of the period before, up to the same time (This month on the 15th at 11:00 is compared with the 1st 00:00 to the 15th 11:00 of last month; when last month has no such day, all of last month is used). Last month is compared with the whole month before it. Times use the server's zone, or `app.timezone` when set.

Every period-based response has a `period` object; build date labels from it:
```json
"period": {
  "period": "THIS_MONTH",
  "from": "2026-12-01T00:00:00", "to": "2026-12-15T11:00:00",
  "previousFrom": "2026-11-01T00:00:00", "previousTo": "2026-11-15T11:00:00",
  "runsToNow": true, "now": "2026-12-15T11:00:00"
}
```
Ranges include `from` and exclude `to`. A comparison is `{ "change": "UP" | "DOWN" | "SAME" | "NEW" | "NONE", "percent": 12, "difference": 1500 }`: `NEW` when the compared value was 0, `NONE` when both are 0 (show nothing). An average is `{ "minutes": 21.4, "count": 486 }` (`minutes` is `null` when `count` is 0).

### Figure definitions
- **Revenue**: grand total of PAID bills, dated by the bill's creation time. Unpaid (DUE) and VOID bills are not counted.
- **Revenue split**: doctor fees, medicine and treatments after their discounts; adds up to revenue.
- **Discounts given**: doctor fee, medicine and treatment discounts on paid bills.
- **Fees earned** (My day): the doctor fee after discount on the doctor's paid bills.
- **Average bill**: revenue divided by the number of paid bills.
- **Patients seen**: queue entries marked SERVED in the period.
- **Waiting time**: check-in to consultation start. **Consultation time**: consultation start to served. Entries missing either time are left out.
- **New patient**: their first served visit at this clinic is in the period; everyone else is returning.
- **Unpaid**: DUE bills created in the period that have an amount (never-calculated bills are not money owed yet).
- **No-shows**: queue entries with status NO_SHOW booked for a day in the period.

### My day
| Endpoint | Returns |
|---|---|
| **GET** `/dashboard/doctor/queue` | Right now, whatever the period: `waiting`, `longestWaitMinutes`, `next` (earliest check-in: `queueId`, `queueNumber`, `patientName`, `minutes` waited) and `inConsultation` (minutes since the consultation started) |
| **GET** `/dashboard/doctor/activity?period=` | `patientsSeen`, `patientsSeenChange`, `consultation` (average) |
| **GET** `/dashboard/doctor/money?period=` | `feesEarned`, `feesEarnedChange`, `discountsGiven`, `paidBills` |
| **GET** `/dashboard/doctor/unfinished` | `items`, oldest first: `kind` (`CONSULTATION_NOT_COMPLETED` or `BILL_NOT_CALCULATED`), `visitId`, `patientId`, `patientName`, `since` (visit opened), `inConsultationNow` |
| **GET** `/dashboard/doctor/clinical?period=` | `topDiagnoses` (top 5 working-diagnosis entries of completed consultations, split on `,` `;` and new lines, case-insensitive), `completedConsultations`, `patientsSeen`, `newPatients`, `returningPatients` |
| **GET** `/dashboard/doctor/visits?period=&page=0&size=10` | The doctor's patients seen (records page) |
| **GET** `/dashboard/doctor/bills?period=&page=0&size=10` | The doctor's paid bills (records page) |

### Clinic
| Endpoint | Returns |
|---|---|
| **GET** `/dashboard/owner/money?period=` | `revenue`, `revenueChange`, `split` (`doctorFees`, `medicine`, `treatments`), `discountsGiven`, `paidBills`, `averageBill`, `unpaidTotal`, `unpaidBills` |
| **GET** `/dashboard/owner/revenue-series?period=` | `bucket` (`HOUR` for today, otherwise `DAY`) and `points` (`date`, `hour`, `current`, `previous`; `previous` is `null` where the compared period has no such day) |
| **GET** `/dashboard/owner/flow?period=` | `patientsSeen`, `patientsSeenChange`, `newPatients`, `returningPatients`, `waiting`, `waitingChange` (`difference` in minutes), `noShows`, `patientsPerBucket`, `checkInsByHour` (24 counts) |
| **GET** `/dashboard/owner/doctors?period=` | `rows` (one per doctor who saw patients or had paid bills, sorted by revenue) and `totals` (averages across all patients) |
| **GET** `/dashboard/owner/bills?period=&status=paid&page=0&size=10` | Paid (`status=paid`, default) or unpaid (`status=unpaid`) bills |
| **GET** `/dashboard/owner/visits?period=&doctorId=&page=0&size=10` | Patients seen, optionally for one doctor |
| **GET** `/dashboard/owner/no-shows?period=&page=0&size=10` | No-shows |

A records page is `{ "period": {...}, "total": 412, "sum": 1250000, "page": 0, "size": 10, "items": [...] }`, newest first; `total` and `sum` cover all records, `sum` is `null` for visits. `size` is at most 100.

## Authentication and Authorization

### Authentication Endpoints

#### Login
**POST** `/api/auth/login`

Authenticates a user and returns JWT tokens.

**Request Body:**
```json
{
  "username": "doctor",
  "password": "password123",
  "tenantCode": "HMA001"
}
```

**Response:**
```json
{
  "accessToken": "eyJhbGciOiJSUzI1NiJ9...",
  "refreshToken": "550e8400-e29b-41d4-a716-446655440000",
  "user": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "username": "doctor",
    "fullName": "Dr. John Doe",
    "roles": ["DOCTOR"],
    "permissions": ["PATIENT_VIEW", "CONSULT_VIEW"],
    "displayPosition": "DOCTOR",
    "mustChangePassword": false,
    "passwordResetBy": null,
    "passwordResetAt": null
  }
}
```

**Must change password:** when the user has a new account or an admin reset their password, the response has `mustChangePassword: true`, an empty `permissions` list, and (after an admin reset) `passwordResetBy` / `passwordResetAt`. The access token is restricted: every request except `POST /api/auth/change-password`, `GET /api/auth/me` and `POST /api/auth/logout` answers `403 {"error": "Change your password first", "code": "PASSWORD_CHANGE_REQUIRED"}`. Refresh keeps the restriction until the password is changed.

**Status Codes:**
- `200` - Login successful
- `401` - Wrong username or password (same message for both: "Invalid username or password"), unknown tenant code, or "User account is disabled"
- `400` - Missing or too short fields

#### Refresh Token
**POST** `/api/auth/refresh`

Refreshes an access token using a refresh token.

**Request Body:**
```json
{
  "refreshToken": "550e8400-e29b-41d4-a716-446655440000"
}
```

**Response:**
```json
{
  "accessToken": "eyJhbGciOiJSUzI1NiJ9...",
  "refreshToken": "550e8400-e29b-41d4-a716-446655440001",
  "user": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "username": "doctor",
    "fullName": "Dr. John Doe",
    "role": "DOCTOR"
  }
}
```

**Status Codes:**
- `200` - Token refreshed successfully
- `401` - Invalid or expired refresh token

#### Change Password
**POST** `/api/auth/change-password`

Any logged-in user, including one with the restricted "must change password" token.

**Request Body:**
```json
{
  "currentPassword": "Xy7#kPq2mN4z",
  "newPassword": "Clinic#2027"
}
```

**Rules for the new password:** 8 to 128 characters, an uppercase letter, a lowercase letter, a number and a symbol, not the same as the username, different from the current password. Passwords do not expire.

**Response:** same shape as Login, with full permissions and `mustChangePassword: false`. All the user's other sessions are signed out (their refresh tokens stop working).

**Status Codes:**
- `200` - Password changed
- `400` - "Current password is incorrect", or "The new password needs: ..." listing every broken rule

#### Logout
**POST** `/api/auth/logout`

Invalidates the refresh token and logs out the user.

**Request Body:**
```json
{
  "refreshToken": "550e8400-e29b-41d4-a716-446655440000"
}
```

**Status Codes:**
- `204` - Logout successful
- `401` - Invalid refresh token

#### Get Current User
**GET** `/api/auth/me`

Returns the currently authenticated user's full profile.

**Headers:**
```
Authorization: Bearer eyJhbGciOiJSUzI1NiJ9...
```

**Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "username": "doctor",
  "fullName": "Dr. John Doe",
  "email": "john.doe@hospital.com",
  "phone": "+94771234567",
  "role": "DOCTOR",
  "doctorCharge": 1500.00,
  "tenantId": "550e8400-e29b-41d4-a716-446655440001",
  "createdAt": "2024-01-15T08:00:00",
  "updatedAt": "2024-01-15T08:00:00"
}
```

**Status Codes:**
- `200` - User profile retrieved successfully
- `401` - Missing or invalid token

### Tenant Context
All API calls (except tenant management) require tenant context. Tenant is derived from the subdomain (e.g., `hma001.localhost` maps to tenant code `HMA001`). The `X-Tenant-ID` header is informational only and is not used for authentication.

### User Authentication
All protected endpoints require a valid JWT access token in the `Authorization` header:

```
Authorization: Bearer eyJhbGciOiJSUzI1NiJ9...
```

Access tokens expire after 10 minutes. The frontend should use the refresh token to obtain a new access token when needed.

### Role-Based Access Control
Different endpoints may require specific user roles:
- **Admin**: Full access to all endpoints
- **Doctor**: Access to patient, visit, prescription, and queue management
- **Pharmacist**: Access to medicine, dispensing, and supply management
- **Receptionist**: Access to patient registration and queue management

---

## Rate Limiting

API endpoints may be subject to rate limiting to prevent abuse:
- Standard limit: 1000 requests per hour per tenant
- Burst limit: 100 requests per minute

Rate limit headers are included in responses:
- `X-RateLimit-Limit`: Total requests allowed
- `X-RateLimit-Remaining`: Requests remaining
- `X-RateLimit-Reset`: Time when limit resets (Unix timestamp)

---

## Version Information

Current API version: **v1**

Version information is included in response headers:
- `API-Version: 1.0`

---

*Last updated: August 7, 2026*

---

## Documentation Changes Summary

This documentation has been updated to reflect the actual API implementation. Key changes include:

### Added Sections:
- **Role Management API**: Complete documentation for role CRUD operations, permission management, and user role assignments
- **Summary API**: Daily summary endpoint for doctor statistics
- **Queue Search**: Added queue search by patient name/phone endpoint
- **Queue Get by ID**: Added endpoint to retrieve specific queue entries

### Updated Sections:
- **User Management API**: Updated DTOs to match actual implementation (fullName instead of firstName/lastName, roles array instead of single role, added permissions and displayPosition fields)
- **Tenant Management API**: Updated DTOs to remove updatedAt field
- **Authentication API**: Fixed logout response status code from 200 to 204
- **User Roles**: Added NURSE role and reference to Role Management API for custom roles

### Technical Corrections:
- All API paths now match the actual controller mappings
- Response structures align with actual DTO implementations
- Status codes reflect actual HTTP responses from controllers
- Added missing endpoints that exist in implementation but were not documented
- Added the Clinical Terms API (`/clinical-terms`) and the `CLINICAL_TERMS_MANAGE` permission
- Requests refused by a permission check now return `403` instead of `500`
- Added the Dashboards API (`/dashboard/doctor/*`, `/dashboard/owner/*`).
- The top summary bar's charity (`/summary/today`) now also includes treatment discounts.
