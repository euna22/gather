package com.example.gather.service;

import com.example.gather.dto.MeetingPlacesRequest;
import com.example.gather.dto.MeetingPlacesResponse;
import com.example.gather.dto.MeetingPlacesShareRequest;
import com.example.gather.entity.MeetingPlaces;
import com.example.gather.entity.Meetings;
import com.example.gather.entity.SavedPlaces;
import com.example.gather.entity.Users;
import com.example.gather.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class MeetingPlacesService {

    private final MeetingPlacesRepository meetingPlacesRepository;
    private final SavedPlacesRepository savedPlacesRepository;
    private final MeetingsRepository meetingsRepository;
    private final UserRepository userRepository;
    private final MeetingMembersRepository meetingMembersRepository;

    @Transactional
    public List<MeetingPlacesResponse> shareSavedPlaces(Long userId, Long meetingId, MeetingPlacesShareRequest request) {

        meetingMembersRepository.findByMeeting_IdAndUser_Id(meetingId, userId)
                .orElseThrow(() -> new IllegalArgumentException("모임 참여자가 아닙니다."));

        Meetings meeting = meetingsRepository.findById(meetingId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 모임입니다."));

        Users user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 사용자입니다."));

        List<MeetingPlaces> meetingPlaces = request.getPlaceIds().stream()
                .map(placeId -> {
                    SavedPlaces savedPlace = savedPlacesRepository.findByIdAndUser_Id(placeId, userId)
                            .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 저장 장소입니다."));

                    if(meetingPlacesRepository.existsByMeeting_IdAndPlace_Id(meetingId, placeId)) {
                        throw new IllegalArgumentException("이미 공유된 장소입니다.");
                    }

                    return MeetingPlaces.createShared(
                            meeting, user, savedPlace
                    );
                }).toList();

        List<MeetingPlaces> saved = meetingPlacesRepository.saveAll(meetingPlaces);

        return saved.stream().map(this::toResponse).toList();
    }

    @Transactional
    public MeetingPlacesResponse createMeetingPlace(Long userId, Long meetingId, MeetingPlacesRequest request) {

        meetingMembersRepository.findByMeeting_IdAndUser_Id(meetingId, userId)
                .orElseThrow(() -> new IllegalArgumentException("모임 참여자가 아닙니다."));

        Meetings meeting = meetingsRepository.findById(meetingId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 모임입니다."));

        Users user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 사용자입니다."));

        MeetingPlaces place = MeetingPlaces.createDirect(
                meeting,
                user,
                request.getInputType(),
                request.getUrl(),
                request.getName(),
                request.getRegionName(),
                request.getCategory(),
                request.getLatitude(),
                request.getLongitude(),
                request.getMemo()
        );

        MeetingPlaces saved = meetingPlacesRepository.save(place);

        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<MeetingPlacesResponse> getMeetingPlaces(Long userId, Long meetingId) {

        meetingMembersRepository.findByMeeting_IdAndUser_Id(meetingId, userId)
                .orElseThrow(() -> new IllegalArgumentException("모임 참여자가 아닙니다."));

        return meetingPlacesRepository.findAllByMeeting_Id(meetingId)
                .stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public MeetingPlacesResponse getOneMeetingPlace(Long userId, Long meetingId, Long meetingPlaceId) {

        meetingMembersRepository.findByMeeting_IdAndUser_Id(meetingId, userId)
                .orElseThrow(() -> new IllegalArgumentException("모임 참여자가 아닙니다."));

        MeetingPlaces place = meetingPlacesRepository.findByIdAndMeeting_Id(meetingPlaceId, meetingId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 장소입니다."));

        return toResponse(place);
    }

    @Transactional
    public MeetingPlacesResponse updateMeetingPlace(Long userId, Long meetingId, Long MeetingPlaceId, MeetingPlacesRequest request) {

        meetingMembersRepository.findByMeeting_IdAndUser_Id(meetingId, userId)
                .orElseThrow(() -> new IllegalArgumentException("모임 참여자가 아닙니다."));

        MeetingPlaces place = meetingPlacesRepository.findByIdAndMeeting_Id(MeetingPlaceId, meetingId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 장소입니다."));

        if(!place.getUser().getId().equals(userId)) {
            throw new IllegalArgumentException("장소를 수정할 권한이 없습니다.");
        }

        place.updateMeetingPlace(
                request.getInputType(),
                request.getUrl(),
                request.getName(),
                request.getRegionName(),
                request.getCategory(),
                request.getLatitude(),
                request.getLongitude(),
                request.getMemo()
        );

        return toResponse(place);
    }

    @Transactional
    public void deleteMeetingPlace(Long userId, Long meetingId, Long MeetingPlaceId) {

        meetingMembersRepository.findByMeeting_IdAndUser_Id(meetingId, userId)
                .orElseThrow(() -> new IllegalArgumentException("모임 참여자가 아닙니다."));

        MeetingPlaces place = meetingPlacesRepository.findByIdAndMeeting_Id(MeetingPlaceId, meetingId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 장소입니다."));

        if(!place.getUser().getId().equals(userId)) {
            throw new IllegalArgumentException("장소를 삭제할 권한이 없습니다.");
        }

        meetingPlacesRepository.delete(place);
    }

    private MeetingPlacesResponse toResponse(MeetingPlaces place) {

        return new MeetingPlacesResponse(
                place.getId(),
                place.getMeeting().getId(),
                place.getUser().getId(),
                place.getPlace() != null ? place.getPlace().getId() : null,
                place.getInputType(),
                place.getUrl(),
                place.getName(),
                place.getRegionName(),
                place.getCategory(),
                place.getLatitude(),
                place.getLongitude(),
                place.getMemo()
        );
    }
}
