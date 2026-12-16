

import db from "../db.js";

export async function getDepartments({
    includeDoctors = true,
    includeSchedule = true,
    search = ""
} = {}) {
    try {
        const result = await db.query(`
            SELECT
                d.name AS department_name,
                d.category AS department_category,
                d.description AS department_description,

                doc.name AS doctor_name,
                doc.doctor_type,
                doc.designation,
                doc.specialty,
                doc.qualifications,
                doc.biography,
                doc.expertise,

                CASE
                    WHEN $2::boolean THEN
                        STRING_AGG(
                            ds.day_of_week || ': ' ||
                            TO_CHAR(ds.start_time, 'HH12:MI AM') || ' - ' ||
                            TO_CHAR(ds.end_time, 'HH12:MI AM') ||
                            CASE
                                WHEN ds.location IS NOT NULL
                                THEN ' (' || ds.location || ')'
                                ELSE ''
                            END,
                            ' | ' ORDER BY
                                CASE ds.day_of_week
                                    WHEN 'Monday' THEN 1
                                    WHEN 'Tuesday' THEN 2
                                    WHEN 'Wednesday' THEN 3
                                    WHEN 'Thursday' THEN 4
                                    WHEN 'Friday' THEN 5
                                    WHEN 'Saturday' THEN 6
                                    WHEN 'Sunday' THEN 7
                                    ELSE 8
                                END
                        )
                    ELSE NULL
                END AS schedule

            FROM public.departments d

            LEFT JOIN public.doctors doc
                ON doc.department_id = d.id
                AND doc.is_active = true
                AND $1::boolean = true

            LEFT JOIN public.doctor_schedules ds
                ON ds.doctor_id = doc.id
                AND ds.is_available = true
                AND $2::boolean = true

            WHERE d.is_active = true
                AND (
                    $3::text = ''
                    OR d.name ILIKE '%' || $3 || '%'
                    OR d.category ILIKE '%' || $3 || '%'
                    OR (
                        $1::boolean = true
                        AND (
                            doc.name ILIKE '%' || $3 || '%'
                            OR doc.specialty ILIKE '%' || $3 || '%'
                            OR doc.designation ILIKE '%' || $3 || '%'
                        )
                    )
                )

            GROUP BY
                d.id,
                d.name,
                d.category,
                d.description,
                doc.id,
                doc.name,
                doc.doctor_type,
                doc.designation,
                doc.specialty,
                doc.qualifications,
                doc.biography,
                doc.expertise

            ORDER BY d.name, doc.name;
        `, [
            includeDoctors,
            includeDoctors && includeSchedule,
            search.trim()
        ]);

        console.log("Fetched departments successfully:", result.rows);

        return {
            success: true,
            data: result.rows
        };

    } catch (error) {
        console.error("Failed to fetch departments:", error);

        return {
            success: false,
            error: "Failed to fetch department information"
        };
    }
}



export async function getDoctors({
    includeDoctors = true,
    includeSchedule = true,
    name = ""
} = {}) {
    try {
        const result = await db.query(`
            SELECT
                CASE WHEN $1::boolean THEN d.name END AS name,
                CASE WHEN $1::boolean THEN d.doctor_type END AS doctor_type,
                CASE WHEN $1::boolean THEN d.designation END AS designation,
                CASE WHEN $1::boolean THEN d.specialty END AS specialty,
                CASE WHEN $1::boolean THEN d.qualifications END AS qualifications,
                CASE WHEN $1::boolean THEN d.biography END AS biography,
                CASE WHEN $1::boolean THEN d.expertise END AS expertise,

                CASE
                    WHEN $1::boolean AND $2::boolean THEN
                        STRING_AGG(
                            ds.day_of_week || ': ' ||
                            TO_CHAR(ds.start_time, 'HH12:MI AM') || ' - ' ||
                            TO_CHAR(ds.end_time, 'HH12:MI AM') ||
                            CASE
                                WHEN ds.location IS NOT NULL
                                THEN ' (' || ds.location || ')'
                                ELSE ''
                            END,
                            ' | ' ORDER BY
                                CASE ds.day_of_week
                                    WHEN 'Monday' THEN 1
                                    WHEN 'Tuesday' THEN 2
                                    WHEN 'Wednesday' THEN 3
                                    WHEN 'Thursday' THEN 4
                                    WHEN 'Friday' THEN 5
                                    WHEN 'Saturday' THEN 6
                                    WHEN 'Sunday' THEN 7
                                    ELSE 8
                                END
                        )
                    ELSE NULL
                END AS weekly_schedule

            FROM public.doctors d

            LEFT JOIN public.doctor_schedules ds
                ON ds.doctor_id = d.id
                AND ds.is_available = true
                AND $2::boolean = true

            WHERE d.is_active = true
                AND (
                    $3::text = ''
                    OR d.name ILIKE '%' || $3 || '%'
                )

            GROUP BY
                d.id,
                d.name,
                d.doctor_type,
                d.designation,
                d.specialty,
                d.qualifications,
                d.biography,
                d.expertise

            ORDER BY d.name;
        `, [
            includeDoctors,
            includeSchedule,
            name.trim()
        ]);

        console.log("Fetched doctors:", result.rows); // Debugging line

        return {
            success: true,
            data: result.rows
        };

    } catch (error) {
        console.error("Failed to fetch doctors:", error);

        return {
            success: false,
            error: "Failed to fetch doctors"
        };
    }
}
