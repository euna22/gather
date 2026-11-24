package com.example.gather.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@AllArgsConstructor
public class CommentsResponse {

    private Long commentId;
    private Long userId;
    private String comment;
    private String userName;
    private LocalDateTime updatedAt;
}