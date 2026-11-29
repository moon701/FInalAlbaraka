# Al-Baraka Orphan Care City — Academic Architecture & PHP 8 / AWS Migration Guide

**Official Academic Project Title:**
*Development of an Integrated Web Platform for Managing Humanitarian Initiatives with Smart Payment Verification Using AWS*

**Organization:** Al-Baraka Orphan Care City (مدينة البركة لرعاية الأيتام)
**Authors:** Amaal Ismail, Dyala Shaath
**Academic Supervisor:** Dr. Shadia Baroud — Al-Aqsa University

---

## 1. Runtime Distinction (Development Prototype vs. Target Academic Stack)

| Layer | Executable Prototype (AI Studio Runtime) | Target Academic Production Architecture |
| :--- | :--- | :--- |
| **Frontend** | React 19, TypeScript, Tailwind CSS v4 (Arabic RTL + English LTR) | HTML5, CSS3, Vanilla JS / Modular Templates |
| **Backend** | Node.js 22 + Express 4 (`server.ts`, modular `/server/*`) | PHP 8.2+ Object-Oriented MVC (`app/Controllers`, `app/Models`, `app/Services`) |
| **Database** | Normalized 23-entity relational store (`data/albaraka_store.json`) | MySQL 8.0 InnoDB (`docs/mysql_schema.sql`) via PDO Prepared Statements |
| **Storage** | Private local receipt vault (`/uploads/receipts`) + HMAC signed URLs | Private Amazon S3 Bucket + AWS Pre-Signed URLs (15-min TTL) |
| **OCR & Verification** | Deterministic Rule Engine Simulation (`Simulation Mode` clearly labeled) | S3 Event → AWS Lambda (Python 3.12) → Amazon Textract → API Gateway Webhook |
| **Notifications** | In-app notifications persisted per user + SES simulation log | Amazon SES transactional email + In-app notification center |

> **Honesty & Transparency Rule:** This runtime uses the Node.js/Express backend and a transparent Smart Verification Simulation Mode when AWS credentials are not configured in `.env`. It never pretends that live AWS Textract calls or external bank transfers occurred.

---

## 2. Equivalent PHP 8 OOP MVC Directory Mapping

When migrating the Express routes (`server.ts`) to PHP 8.x:

```text
albaraka-php/
├── public/index.php                   # Front Controller & Router
├── config/database.php                # PDO MySQL 8.0 Connection (Prepared Statements)
├── config/aws.php                     # AWS SDK for PHP (S3, SES) from env vars
├── app/
│   ├── Core/AuthMiddleware.php        # Session & 8-Role RBAC Guard
│   ├── Core/CsrfGuard.php             # CSRF Token Validator
│   ├── Controllers/
│   │   ├── PublicController.php       # Home, About, Initiatives, Sponsorship, News
│   │   ├── DonationController.php     # Checkout, Receipt Upload, Confirmation
│   │   ├── VerificationController.php # Accountant OCR Queue & Audit Decisions
│   │   ├── BeneficiaryController.php  # Beneficiaries, Families, Guardians CRUD
│   │   └── ReportController.php       # RBAC-scoped CSV/PDF Exports
│   ├── Models/                        # 23 PDO Repository Classes
│   └── Services/
│       ├── AwsS3ReceiptService.php    # Private S3 Upload + Pre-Signed URL Generator
│       ├── VerificationRuleEngine.php # Multi-factor OCR Confidence & Match Rules
│       └── SesMailerService.php       # Amazon SES Notification Dispatch
└── lambda/
    └── receipt_verifier.py            # Python 3.12 Lambda triggered by S3 ObjectCreated
```

### Equivalent AWS Lambda (Python) Receipt Processor (`lambda/receipt_verifier.py`)

```python
import boto3, json, re, os, urllib.request

textract = boto3.client('textract')

def lambda_handler(event, context):
    record = event['Records'][0]['s3']
    bucket = record['bucket']['name']
    key = record['object']['key']

    response = textract.detect_document_text(
        Document={'S3Object': {'Bucket': bucket, 'Name': key}}
    )
    lines = [b['Text'] for b in response['Blocks'] if b['BlockType'] == 'LINE']
    full_text = "\n".join(lines)

    # Extract amount & reference candidates, compute confidence,
    # and POST via signed API Gateway webhook to PHP backend.
    # Never auto-approve solely on amount match: enforce reference + date + confidence rules.
    return {'statusCode': 200, 'body': json.dumps({'lines_extracted': len(lines)})}
```

---

## 3. Payment Verification Decision Rules

1. **Initial Status:** Every uploaded receipt starts as `Pending` (`Requires Manual Review` or `Processing` during inspection).
2. **No Single-Field Auto-Approval:** Matching amount alone is insufficient. Automated approval recommendation requires:
   - OCR confidence $\ge 90\%$
   - Exact Transaction Reference match
   - Exact Expected Amount match
   - Payment date within tolerance ($\le 3$ days)
   - No duplicate transaction reference in `donations`
3. **Human Accountability:** An Accountant or Super Administrator reviews the signed receipt preview, extracted text, and discrepancy breakdown. Donors are strictly blocked at the server level (`403 Forbidden`) from reviewing or approving their own donations.
4. **Immutable Audit Trail:** Every status change records `actor_user_id`, `actor_role`, timestamp, and review notes into `audit_logs`.

---

## 4. Academic Testing Checklist (15 Verification Scenarios)

1. Visitor browses humanitarian initiatives with category/location/status filters.
2. New user registers and receives `donor` role with hashed password (`scrypt`).
3. Donor signs in with server-issued Bearer token held in memory.
4. Donor submits a structured donation form with validation and pre-submission summary.
5. Donor uploads a receipt (`JPG`/`PNG`/`PDF`), stored privately (not publicly listed).
6. Receipt enters `Pending` status and appears in Confirmation Page & Accountant Queue.
7. Accountant inspects receipt via signed URL preview + extracted OCR comparison.
8. Accountant approves or rejects with internal note (logged in `audit_logs`).
9. Donor receives in-app notification of verification decision.
10. Super Admin / Initiative Manager creates a new initiative and sees it live on Public Site.
11. Data Entry Operator registers a beneficiary with National ID duplicate detection.
12. Guardian logs in and sees ONLY their authorized family & linked children.
13. Initiative Manager views live initiative funding & beneficiary analytics.
14. Administrator generates and exports CSV/Excel/Print-PDF reports.
15. Unauthorized role attempting restricted `/api/*` endpoint receives HTTP `403 Forbidden`.
