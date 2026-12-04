# COBOL core: requirements
1. WHEN source is fixed format THEN columns 1-6 and 73+ SHALL be ignored and column 7 `*` lines SHALL be comments.
2. WHEN a numeric value is stored THEN extra decimals SHALL be truncated unless ROUNDED, and digits beyond the picture SHALL be dropped.
3. WHEN a numeric field is DISPLAYed THEN it SHALL print zero-padded digits, the decimal point, and a leading sign if signed (GnuCOBOL style).
4. WHEN a statement is not supported THEN parsing SHALL fail with the statement name and line number.
5. Edited pictures (Z 9 , . $ + - * CR DB, fixed and floating) SHALL format exactly like GnuCOBOL.
