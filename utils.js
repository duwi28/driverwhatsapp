// Fungsi utilitas untuk normalisasi ID driver
function normalizeDriverId(id) {
    return String(id || '').replace(/^#+/, '').replace(/^0+/, '');
}
 
module.exports = { normalizeDriverId }; 