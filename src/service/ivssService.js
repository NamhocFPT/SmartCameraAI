import { get, getAccessToken } from '../utils/request';

// ============================================================
// IVSS Presence & Camera APIs
// ============================================================

/**
 * UC-APM-02, UC-APM-09: Lấy danh sách hiện diện cuộc họp
 * GET /ivss/meetings/:meetingId/presence
 * @param {string} meetingId
 * @returns {Promise<object>} { participants[], meetingUnmatchedIdentityCount }
 */
export const getMeetingPresence = async (meetingId) => {
    return await get(`/ivss/meetings/${meetingId}/presence`);
};

/**
 * UC-APM-07, UC-APM-08: Lấy timeline vào/ra từng người trong cuộc họp
 * GET /ivss/meetings/:meetingId/presence/:userId
 * @param {string} meetingId
 * @param {string} userId
 * @returns {Promise<object>} { duration, timeline: { segments[], events[] } }
 */
export const getUserPresenceTimeline = async (meetingId, userId) => {
    return await get(`/ivss/meetings/${meetingId}/presence/${userId}`);
};

/**
 * UC-APM (xuất báo cáo): Tải PDF báo cáo điểm danh cuộc họp
 * GET /ivss/meetings/:meetingId/presence/report
 * Response: PDF file blob (Content-Disposition: attachment)
 * @param {string} meetingId
 * @returns {Promise<Blob>} PDF file blob
 */
export const downloadPresenceReport = async (meetingId) => {
    const API_BASE_URL = 'http://localhost:3000/api/v1';
    const token = getAccessToken();
    const res = await fetch(`${API_BASE_URL}/ivss/meetings/${meetingId}/presence/report`, {
        method: 'GET',
        headers: {
            'Authorization': `Bearer ${token}`,
        },
    });
    if (!res.ok) {
        // eslint-disable-next-line no-throw-literal
        throw {
            success: false,
            error: {
                message: 'Không thể tải báo cáo. Vui lòng thử lại sau.',
                code: 'REPORT_DOWNLOAD_FAILED',
            },
        };
    }
    return await res.blob();
};
