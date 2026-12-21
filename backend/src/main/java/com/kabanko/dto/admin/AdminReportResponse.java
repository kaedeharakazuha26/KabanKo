package com.kabanko.dto.admin;

import java.util.List;

public record AdminReportResponse(
        String period,
        String timezone,
        List<ReportBucketDto> buckets
) {
}
