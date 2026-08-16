package com.tixolve.knowledge.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.*;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;
import java.io.IOException;
import java.io.InputStream;
import java.time.Duration;

@Service
public class S3StorageService {

    private static final Logger log = LoggerFactory.getLogger(S3StorageService.class);

    private final S3Client    s3;
    private final S3Presigner presigner;

    @Value("${app.s3.bucket}") private String bucket;

    public S3StorageService(S3Client s3, S3Presigner presigner) {
        this.s3        = s3;
        this.presigner = presigner;
    }

    public void upload(String s3Key, MultipartFile file) {
        try {
            var request = PutObjectRequest.builder()
                .bucket(bucket)
                .key(s3Key)
                .contentType(file.getContentType())
                .contentLength(file.getSize())
                .build();
            s3.putObject(request, RequestBody.fromInputStream(file.getInputStream(), file.getSize()));
            log.info("Uploaded {} ({} bytes) to s3://{}/{}", file.getOriginalFilename(), file.getSize(), bucket, s3Key);
        } catch (IOException e) {
            throw new RuntimeException("Failed to upload file to S3: " + e.getMessage(), e);
        }
    }

    public InputStream download(String s3Key) {
        var request = GetObjectRequest.builder().bucket(bucket).key(s3Key).build();
        return s3.getObject(request);
    }

    public String presignedUrl(String s3Key) {
        var getRequest = GetObjectRequest.builder().bucket(bucket).key(s3Key).build();
        var presignRequest = GetObjectPresignRequest.builder()
            .signatureDuration(Duration.ofMinutes(15))
            .getObjectRequest(getRequest)
            .build();
        return presigner.presignGetObject(presignRequest).url().toString();
    }

    public void delete(String s3Key) {
        s3.deleteObject(DeleteObjectRequest.builder().bucket(bucket).key(s3Key).build());
        log.info("Deleted s3://{}/{}", bucket, s3Key);
    }
}
