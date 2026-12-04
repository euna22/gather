package com.example.gather.repository;

import com.example.gather.entity.Comments;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CommentsRepository extends JpaRepository<Comments, Long> {
    // 특정 모임의 댓글 전체 삭제
    void deleteAllByMeeting_Id(Long meetingId);

    List<Comments> findAllByMeetingPlace_Id(Long meetingPlaceId);

    List<Comments> findAllByMeetingPlace_IdOrderByCreatedAtDesc(Long meetingPlaceId);
}
