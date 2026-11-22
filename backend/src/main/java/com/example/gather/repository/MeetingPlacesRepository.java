package com.example.gather.repository;

import com.example.gather.entity.MeetingPlaces;
import com.example.gather.entity.SavedPlaces;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface MeetingPlacesRepository extends JpaRepository<MeetingPlaces, Long> {

    List<MeetingPlaces> findAllByMeeting_Id(Long meetingId);

    Optional<MeetingPlaces> findByIdAndUser_Id(Long id, Long userId);

    Optional<MeetingPlaces> findByIdAndMeeting_Id(Long id, Long meetingId);

    boolean existsByMeeting_IdAndPlace_Id(Long meetingId, Long placeId);
}
