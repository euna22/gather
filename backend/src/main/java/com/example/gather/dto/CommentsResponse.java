package com.example.gather.dto;

import com.example.gather.entity.Users;
import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@AllArgsConstructor
public class CommentsResponse {

    private String comment;
    private String userName;
    private LocalDateTime updatedAt;
}
