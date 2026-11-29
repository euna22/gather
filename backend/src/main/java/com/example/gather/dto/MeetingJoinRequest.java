package com.example.gather.dto;

public class MeetingJoinRequest {

    private String inviteCode;
    private String participantName;

    public String getInviteCode() { return inviteCode; }
    public void setInviteCode(String inviteCode) {
        this.inviteCode = inviteCode;
    }

    public String getParticipantName() { return participantName; }
    public void setParticipantName(String participantName) { this.participantName = participantName; }
}