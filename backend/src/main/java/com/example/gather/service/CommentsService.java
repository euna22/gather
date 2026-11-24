package com.example.gather.service;

import com.example.gather.dto.CommentsRequest;
import com.example.gather.dto.CommentsResponse;
import com.example.gather.entity.Comments;
import com.example.gather.entity.MeetingPlaces;
import com.example.gather.entity.Meetings;
import com.example.gather.entity.Users;
import com.example.gather.repository.CommentsRepository;
import com.example.gather.repository.MeetingMembersRepository;
import com.example.gather.repository.MeetingPlacesRepository;
import com.example.gather.repository.MeetingsRepository;
import com.example.gather.repository.UserRepository;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class CommentsService {

    private final CommentsRepository commentsRepository;
    private final MeetingPlacesRepository meetingPlacesRepository;
    private final MeetingMembersRepository meetingMembersRepository;
    private final MeetingsRepository meetingsRepository;
    private final UserRepository userRepository;
    private final EntityManager entityManager;

    @Transactional
    public CommentsResponse createComment(
            Long userId,
            Long meetingId,
            Long meetingPlaceId,
            CommentsRequest request) {

        validateMember(userId, meetingId);

        Meetings meeting = meetingsRepository.findById(meetingId)
                .orElseThrow(() ->
                        new IllegalArgumentException("존재하지 않는 모임입니다."));

        MeetingPlaces place = meetingPlacesRepository
                .findByIdAndMeeting_Id(meetingPlaceId, meetingId)
                .orElseThrow(() ->
                        new IllegalArgumentException("존재하지 않는 장소입니다."));

        Users user = userRepository.findById(userId)
                .orElseThrow(() ->
                        new IllegalArgumentException("존재하지 않는 사용자입니다."));

        Comments comment = Comments.builder()
                .user(user)
                .meeting(meeting)
                .meetingPlace(place)
                .comment(request.getComment())
                .build();

        Comments saved = commentsRepository.save(comment);

        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<CommentsResponse> getComments(
            Long userId,
            Long meetingId,
            Long meetingPlaceId) {

        validateMember(userId, meetingId);
        validateMeetingPlace(meetingId, meetingPlaceId);

        return commentsRepository
                .findAllByMeetingPlace_IdOrderByCreatedAtDesc(meetingPlaceId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public CommentsResponse updateComment(
            Long userId,
            Long meetingId,
            Long meetingPlaceId,
            Long commentId,
            CommentsRequest request) {

        validateMember(userId, meetingId);
        validateMeetingPlace(meetingId, meetingPlaceId);

        Comments comment = getComment(
                meetingId,
                meetingPlaceId,
                commentId
        );

        if (!comment.getUser().getId().equals(userId)) {
            throw new IllegalArgumentException("수정할 권한이 없습니다.");
        }

        comment.updateComment(request.getComment());

        // @PreUpdate에서 updatedAt이 갱신된 후 응답을 만듭니다.
        entityManager.flush();

        return toResponse(comment);
    }

    @Transactional
    public void deleteComment(
            Long userId,
            Long meetingId,
            Long meetingPlaceId,
            Long commentId) {

        validateMember(userId, meetingId);
        validateMeetingPlace(meetingId, meetingPlaceId);

        Comments comment = getComment(
                meetingId,
                meetingPlaceId,
                commentId
        );

        if (!comment.getUser().getId().equals(userId)) {
            throw new IllegalArgumentException("삭제할 권한이 없습니다.");
        }

        commentsRepository.delete(comment);
    }

    private void validateMember(Long userId, Long meetingId) {
        meetingMembersRepository
                .findByMeeting_IdAndUser_Id(meetingId, userId)
                .orElseThrow(() ->
                        new IllegalArgumentException("모임 참여자가 아닙니다."));
    }

    private void validateMeetingPlace(
            Long meetingId,
            Long meetingPlaceId) {

        meetingsRepository.findById(meetingId)
                .orElseThrow(() ->
                        new IllegalArgumentException("존재하지 않는 모임입니다."));

        meetingPlacesRepository
                .findByIdAndMeeting_Id(meetingPlaceId, meetingId)
                .orElseThrow(() ->
                        new IllegalArgumentException("존재하지 않는 장소입니다."));
    }

    private Comments getComment(
            Long meetingId,
            Long meetingPlaceId,
            Long commentId) {

        Comments comment = commentsRepository.findById(commentId)
                .orElseThrow(() ->
                        new IllegalArgumentException("존재하지 않는 댓글입니다."));

        if (!comment.getMeeting().getId().equals(meetingId)
                || !comment.getMeetingPlace().getId().equals(meetingPlaceId)) {
            throw new IllegalArgumentException("해당 장소의 댓글이 아닙니다.");
        }

        return comment;
    }

    private CommentsResponse toResponse(Comments comment) {
        return new CommentsResponse(
                comment.getId(),
                comment.getUser().getId(),
                comment.getComment(),
                comment.getUser().getName(),
                comment.getUpdatedAt()
        );
    }
}