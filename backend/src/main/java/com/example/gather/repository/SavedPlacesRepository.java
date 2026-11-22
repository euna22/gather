package com.example.gather.repository;

import com.example.gather.dto.SavedPlacesResponse;
import com.example.gather.entity.SavedPlaces;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SavedPlacesRepository extends JpaRepository<SavedPlaces, Long> {

    List<SavedPlaces> findAllByUser_Id(Long userId);

    Optional<SavedPlaces> findByIdAndUser_Id(Long id, Long userId);
}
