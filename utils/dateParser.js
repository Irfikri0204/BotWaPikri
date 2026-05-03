function parseDateTime(dateTimeStr) {
    // Expected format: DD-MM-YYYY HH:mm
    const [datePart, timePart] = dateTimeStr.split(' ');
    if (!datePart || !timePart) return null;

    const [day, month, year] = datePart.split('-').map(Number);
    const [hour, minute] = timePart.split(':').map(Number);

    if (isNaN(day) || isNaN(month) || isNaN(year) || isNaN(hour) || isNaN(minute)) {
        return null;
    }

    // Month is 0-indexed in JS Date
    return new Date(year, month - 1, day, hour, minute);
}

module.exports = { parseDateTime };
