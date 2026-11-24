package com.example.gather.service;

import com.example.gather.dto.SavedPlacesRequest;
import com.example.gather.dto.SavedPlacesResponse;
import com.example.gather.entity.SavedPlaces;
import com.example.gather.entity.Users;
import com.example.gather.repository.MeetingPlacesRepository;
import com.example.gather.repository.SavedPlacesRepository;
import com.example.gather.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class SavedPlacesService {

    private final SavedPlacesRepository savedPlacesRepository;
    private final UserRepository userRepository;
    private final MeetingPlacesRepository meetingPlacesRepository;

    @Transactional
    public SavedPlacesResponse savedPlace(
            Long userId,
            SavedPlacesRequest request) {

        Users user = userRepository.findById(userId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "존재하지 않는 사용자입니다."
                        ));

        SavedPlaces place = SavedPlaces.builder()
                .user(user)
                .inputType(request.getInputType())
                .url(request.getUrl())
                .name(request.getName())
                .category(request.getCategory())
                .regionName(request.getRegionName())
                .latitude(request.getLatitude())
                .longitude(request.getLongitude())
                .memo(request.getMemo())
                .build();

        SavedPlaces saved = savedPlacesRepository.save(place);

        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<SavedPlacesResponse> getSavedPlaces(Long userId) {

        userRepository.findById(userId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "존재하지 않는 사용자입니다."
                        ));

        return savedPlacesRepository.findAllByUser_Id(userId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public SavedPlacesResponse getOneSavedPlace(
            Long userId,
            Long placeId) {

        SavedPlaces place = findOwnedPlace(userId, placeId);

        return toResponse(place);
    }

    @Transactional
    public SavedPlacesResponse updateSavedPlace(
            Long userId,
            Long placeId,
            SavedPlacesRequest request) {

        SavedPlaces place = findOwnedPlace(userId, placeId);

        place.updatePlace(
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
    public void deleteSavedPlace(Long userId, Long placeId) {

        SavedPlaces place = findOwnedPlace(userId, placeId);

        meetingPlacesRepository.detachSavedPlace(placeId);

        savedPlacesRepository.delete(place);
    }

    private SavedPlaces findOwnedPlace(Long userId, Long placeId) {
        return savedPlacesRepository.findByIdAndUser_Id(placeId, userId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "존재하지 않는 장소입니다."
                        ));
    }

    private SavedPlacesResponse toResponse(SavedPlaces place) {
        return new SavedPlacesResponse(
                place.getId(),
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