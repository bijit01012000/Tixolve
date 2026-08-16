package com.tixolve.knowledge.entity.enums;

public enum DocumentStatus {
    PENDING,     // uploaded to S3, job not yet started
    PROCESSING,  // ingestion job is running
    COMPLETED,   // all chunks embedded, searchable
    FAILED       // ingestion failed — see ingestion_jobs for error detail
}
