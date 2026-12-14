namespace Timesheet.Domain;

/// <summary>Fascia oraria [Start, End).</summary>
public readonly record struct TimeRange(TimeOnly Start, TimeOnly End)
{
    public bool Overlaps(TimeRange other) => Start < other.End && other.Start < End;

    public override string ToString() => $"{Start:HH\\:mm}–{End:HH\\:mm}";
}

public static class Holidays
{
    /// <summary>Festività nazionali italiane + patrono di Roma (29/6) e San Francesco (4/10, dal 2026).</summary>
    public static bool IsHoliday(DateOnly date) => Of(date.Year).Contains(date);

    public static HashSet<DateOnly> Of(int year)
    {
        var easter = Easter(year);
        var days = new HashSet<DateOnly>
        {
            new(year, 1, 1), new(year, 1, 6), new(year, 4, 25), new(year, 5, 1), new(year, 6, 2),
            new(year, 6, 29), new(year, 8, 15), new(year, 11, 1), new(year, 12, 8), new(year, 12, 25), new(year, 12, 26),
            easter, easter.AddDays(1)
        };
        if (year >= 2026) days.Add(new DateOnly(year, 10, 4));
        return days;
    }

    /// <summary>Pasqua (algoritmo di Meeus/Jones/Butcher).</summary>
    public static DateOnly Easter(int y)
    {
        int a = y % 19, b = y / 100, c = y % 100, d = b / 4, e = b % 4, f = (b + 8) / 25, g = (b - f + 1) / 3;
        int h = (19 * a + b - d - g + 15) % 30, i = c / 4, k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
        int m = (a + 11 * h + 22 * l) / 451, month = (h + l - 7 * m + 114) / 31, day = (h + l - 7 * m + 114) % 31 + 1;
        return new DateOnly(y, month, day);
    }
}
