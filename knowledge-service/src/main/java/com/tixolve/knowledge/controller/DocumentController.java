package com.tixolve.knowledge.controller;

import com.tixolve.knowledge.dto.response.DocumentResponse;
import com.tixolve.knowledge.service.DocumentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.UUID;

@RestController
@RequestMapping("/documents")
@Tag(name = "Documents", description = "Knowledge base document management")
public class DocumentController {

    private final DocumentService documentService;

    public DocumentController(DocumentService documentService) {
        this.documentService = documentService;
    }

    @PostMapping(consumes = "multipart/form-data")
    @Operation(summary = "Upload a document for ingestion (admin only)")
    public ResponseEntity<DocumentResponse> upload(
            @RequestParam("file") MultipartFile file,
            HttpServletRequest request) {
        String tenantId   = request.getHeader("X-Tenant-Id");
        String uploadedBy = request.getHeader("X-User-Id");
        DocumentResponse response = documentService.upload(file, tenantId, uploadedBy);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    @Operation(summary = "List documents for the current tenant")
    public Page<DocumentResponse> list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            HttpServletRequest request) {
        String tenantId = request.getHeader("X-Tenant-Id");
        return documentService.list(tenantId, page, size);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a document by ID")
    public DocumentResponse get(@PathVariable UUID id, HttpServletRequest request) {
        String tenantId = request.getHeader("X-Tenant-Id");
        return documentService.get(id, tenantId);
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete a document (admin only)")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id, HttpServletRequest request) {
        String tenantId = request.getHeader("X-Tenant-Id");
        documentService.delete(id, tenantId);
    }
}
