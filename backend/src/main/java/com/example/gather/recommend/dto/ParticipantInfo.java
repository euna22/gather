package com.example.gather.recommend.dto;

public record ParticipantInfo(
        Long meetingMemberId,
        Long userId,
        String name,
        String departureName) {}
