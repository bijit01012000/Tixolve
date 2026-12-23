#!/bin/bash
# Runs inside LocalStack each time it becomes ready. The community edition keeps
# nothing across restarts, so the bucket must be created again on every start.
export AWS_ENDPOINT_URL=http://localhost:9000 AWS_DEFAULT_REGION=us-east-1
awslocal s3api head-bucket --bucket tixolve-documents 2>/dev/null \
  || awslocal s3 mb s3://tixolve-documents
