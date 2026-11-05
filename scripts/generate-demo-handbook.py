#!/usr/bin/env python3
"""
generate-demo-handbook.py — regenerates the demo knowledge-base PDF.

Usage:
    python3 scripts/generate-demo-handbook.py   # writes /tmp/tixolve-handbook.pdf
    then upload via the Knowledge page (or POST /api/knowledge/documents).

Why a script: the demo PDF lives nowhere durable (object storage is wiped on
Docker resets); regeneration keeps the demo flow reproducible — upload a
fresh copy before any interview run.

Content intentionally includes facts the demo questions rely on:
  - ticket retention: 36 months
  - TIX-4400 warranty: 24 months
  - refund SLA: 14 business days (+ VP sign-off over $10,000)
"""
import sys

LINES = [
    "Tixolve Employee Handbook - Refund and Support Policy (v2.4)",
    "",
    "1. SUPPORT TICKETS. All internal support requests must go through the",
    "Tixolve platform. Tickets are reviewed within one business day. Urgent",
    "tickets are paged to the on-call engineer immediately.",
    "",
    "2. PRODUCT CODE TIX-4400. The TIX-4400 sensor array ships with a 24-month",
    "warranty. Warranty claims require the original purchase order number.",
    "",
    "3. REFUNDS. Refunds are processed within 14 business days of approval.",
    "Approved refunds for orders above $10,000 require VP sign-off.",
    "",
    "4. DATA RETENTION. Closed support tickets are retained for 36 months,",
    "then archived to cold storage. Chat conversations are retained for",
    "12 months and are then permanently deleted.",
    "",
    "5. SECURITY. Report suspected credential leaks to security@tixolve.local",
    "within one hour of discovery. Do not email attachments containing",
    "customer data under any circumstances.",
]


def build_pdf(path):
    content = "BT /F1 11 Tf 54 770 Td 16 TL\n"
    for line in LINES:
        safe = line.replace("(", "\\(").replace(")", "\\)")
        content += f"({safe}) Tj T*\n"
    content += "ET"
    stream = content.encode()

    objs = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
        b"/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        f"<< /Length {len(stream)} >>\nstream\n".encode() + stream + b"\nendstream",
    ]
    out = b"%PDF-1.4\n"
    offsets = []
    for i, obj in enumerate(objs, 1):
        offsets.append(len(out))
        out += f"{i} 0 obj\n".encode() + obj + b"\nendobj\n"
    xref = len(out)
    out += f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode()
    for off in offsets:
        out += f"{off:010d} 00000 n \n".encode()
    out += f"trailer\n<< /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF".encode()
    with open(path, "wb") as f:
        f.write(out)
    print(f"wrote {path} ({len(out)} bytes)")


if __name__ == "__main__":
    build_pdf(sys.argv[1] if len(sys.argv) > 1 else "/tmp/tixolve-handbook.pdf")
