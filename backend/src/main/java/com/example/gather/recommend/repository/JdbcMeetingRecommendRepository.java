package com.example.gather.recommend.repository;

import com.example.gather.recommend.dto.SavedCandidate;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;

@Repository
public class JdbcMeetingRecommendRepository implements MeetingRecommendRepository {

    static final String MEETING_EXISTS = """
            SELECT COUNT(*) FROM meetings WHERE meeting_id = ?
            """;

    /**
     * 참여자별로 가장 최근 선호도/출발지 1건
     * 참여 확정 멤버만: 수락 일시(joined_at)가 있거나 모임 생성자
     */
    static final String FIND_MEMBERS = """
        SELECT mm.meeting_member_id,
               mm.user_id,
               COALESCE(u.name, mm.participant_name) AS name,
               p.time_weight, p.transfer_weight, p.cost_weight,
               mm.departure_name, mm.latitude, mm.longitude
        FROM meeting_members mm
        LEFT JOIN users u ON u.user_id = mm.user_id
        LEFT JOIN user_preferences p
               ON p.preference_id = (SELECT MAX(p2.preference_id)
                                     FROM user_preferences p2
                                     WHERE p2.user_id = mm.user_id)
        WHERE mm.meeting_id = ?
          AND (mm.joined_at IS NOT NULL OR mm.is_owner = TRUE)
        ORDER BY mm.meeting_member_id
        """;;

    static final String DELETE_RECOMMENDED = """
            DELETE FROM candidate_regions WHERE meeting_id = ? AND is_recommendation = TRUE
            """;

    static final String INSERT_CANDIDATE = """
            INSERT INTO candidate_regions
                   (meeting_id, region_name, latitude, longitude, recommendation_rank, is_recommendation)
            VALUES (?, ?, ?, ?, ?, TRUE)
            """;

    static final String FIND_CANDIDATES = """
            SELECT region_id, region_name, latitude, longitude, recommendation_rank, is_recommendation
            FROM candidate_regions
            WHERE meeting_id = ?
            ORDER BY (recommendation_rank IS NULL), recommendation_rank, region_id
            """;

    private final JdbcTemplate jdbc;

    public JdbcMeetingRecommendRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public boolean meetingExists(long meetingId) {
        Integer count = jdbc.queryForObject(MEETING_EXISTS, Integer.class, meetingId);
        return count != null && count > 0;
    }

    @Override
    public List<MemberRow> findMembers(long meetingId) {
        return jdbc.query(FIND_MEMBERS, (rs, i) -> new MemberRow(
                rs.getLong("meeting_member_id"),
                getNullableLong(rs, "user_id"),
                rs.getString("name"),
                decimal(rs, "time_weight"),
                decimal(rs, "transfer_weight"),
                decimal(rs, "cost_weight"),
                rs.getString("departure_name"),
                decimal(rs, "latitude"),
                decimal(rs, "longitude")), meetingId);
    }

    @Override
    @Transactional
    public void replaceRecommendations(long meetingId, List<NewCandidate> rows) {
        jdbc.update(DELETE_RECOMMENDED, meetingId);
        if(rows.isEmpty()) return;
        jdbc.batchUpdate(INSERT_CANDIDATE, rows, rows.size(), (ps, r) -> {
            ps.setLong(1, meetingId);
            ps.setString(2, r.regionName());
            ps.setBigDecimal(3, scale7(r.lat()));
            ps.setBigDecimal(4, scale7(r.lng()));
            ps.setInt(5, r.rank());
        });
    }

    @Override
    public List<SavedCandidate> findCandidates(long meetingId) {
        return jdbc.query(FIND_CANDIDATES, (rs, i) -> {
            int rank = rs.getInt("recommendation_rank");
            Integer rankOrNull = rs.wasNull() ? null : rank;
            return new SavedCandidate(
                    rs.getLong("region_id"),
                    rs.getString("region_name"),
                    rs.getBigDecimal("latitude").doubleValue(),
                    rs.getBigDecimal("longitude").doubleValue(),
                    rankOrNull,
                    rs.getBoolean("is_recommendation"));
        }, meetingId);
    }

    private static Long getNullableLong(ResultSet rs, String column) throws SQLException {
        long value = rs.getLong(column);
        return rs.wasNull() ? null : value;
    }

    private static Double decimal(ResultSet rs, String column) throws SQLException {
        BigDecimal v = rs.getBigDecimal(column);
        return v == null ? null : v.doubleValue();
    }

    /** DECIMAL(10,7)에 맞춘다. */
    private static BigDecimal scale7(double v) {
        return BigDecimal.valueOf(v).setScale(7, RoundingMode.HALF_UP);
    }
}
