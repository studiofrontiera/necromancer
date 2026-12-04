      * TORTURE TEST: FEATURES BEYOND THE DEMO SAMPLES
       IDENTIFICATION DIVISION.
       PROGRAM-ID. TORTURE.
       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01 N              PIC 9(4).
       01 I              PIC 9(4) VALUE 0.
       01 Q              PIC 9(4).
       01 R              PIC 9(4).
       01 S              PIC S9(5)V99 VALUE -7.5.
       01 T              PIC 9(3)V99.
       01 ACC            PIC 9(6) VALUE 0.
       01 GRADE          PIC X.
          88 PASSED      VALUE "A" "B" "C".
          88 FAILED      VALUE "F".
       01 E1             PIC +ZZ9.99.
       01 E2             PIC ZZZ9.99CR.
       01 E3             PIC ***,**9.99.
       01 E4             PIC --,--9.
       PROCEDURE DIVISION.
       START-HERE.
           ACCEPT N.
           ACCEPT GRADE.
           PERFORM ADD-ONE N TIMES.
           DISPLAY "LOOPED " I.
           DIVIDE N BY 7 GIVING Q REMAINDER R.
           DISPLAY "Q=" Q " R=" R.
           DIVIDE 3 INTO N.
           DISPLAY "N/3=" N.
           MULTIPLY 2 BY N.
           COMPUTE T ROUNDED = (N + 0.005) / 4 ** 2.
           DISPLAY "T=" T " S=" S.
           IF PASSED DISPLAY "PASSED" ELSE DISPLAY "NOT PASSED".
           IF NOT FAILED AND N > 10 OR GRADE = "Z"
              DISPLAY "BRANCH 1"
           END-IF
           IF N IS NOT GREATER THAN 10
              DISPLAY "SMALL"
           END-IF
           EVALUATE N
              WHEN 0 THRU 9 DISPLAY "ONE DIGIT"
              WHEN 10 THRU 99 DISPLAY "TWO DIGITS"
              WHEN OTHER DISPLAY "MANY DIGITS"
           END-EVALUATE
           PERFORM VARYING I FROM 1 BY 2 UNTIL I > 9
              ADD I TO ACC
           END-PERFORM
           DISPLAY "ACC=" ACC.
           MOVE S TO E1. MOVE S TO E2. MOVE N TO E3. MOVE S TO E4.
           DISPLAY E1 "|" E2 "|" E3 "|" E4 "|".
           MOVE 1234567 TO ACC.
           DISPLAY "TRUNC=" ACC.
           SUBTRACT 100 FROM S.
           DISPLAY "S=" S.
           PERFORM P1 THRU P2.
           STOP RUN.
       ADD-ONE.
           ADD 1 TO I.
       P1.
           DISPLAY "IN P1".
       P2.
           DISPLAY "IN P2".
