package com.example.gather.repository;

import com.example.gather.entity.MeetingPlaces;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface MeetingPlacesRepository
        extends JpaRepository<MeetingPlaces, Long> {

    List<MeetingPlaces> findAllByMeeting_Id(Long meetingId);

    Optional<MeetingPlaces> findByIdAndUser_Id(
            Long id,
            Long userId
    );

    Optional<MeetingPlaces> findByIdAndMeeting_Id(
            Long id,
            Long meetingId
    );

    boolean existsByMeeting_IdAndPlace_Id(
            Long meetingId,
            Long placeId
    );

    // 특정 모임의 장소 전체 삭제
    void deleteAllByMeeting_Id(Long meetingId);

    @Modifying(flushAutomatically = true)
    @Query("""
            update MeetingPlaces mp
            set mp.place = null
            where mp.place.id = :placeId
            """)
    int detachSavedPlace(@Param("placeId") Long placeId);
}