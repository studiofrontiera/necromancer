      *================================================================
      * LOAN  -  MONTHLY AMORTIZATION SCHEDULE (FIXED PAYMENT)
      *================================================================
       IDENTIFICATION DIVISION.
       PROGRAM-ID. LOAN.
       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01 WS-BALANCE       PIC 9(9)V99.
       01 WS-ANNUAL-RATE   PIC 99V999.
       01 WS-PAYMENT       PIC 9(7)V99.
       01 WS-MONTH         PIC 9(3) VALUE ZERO.
       01 WS-INTEREST      PIC 9(7)V99.
       01 WS-PRINCIPAL     PIC 9(7)V99.
       01 WS-TOTAL-INT     PIC 9(9)V99 VALUE ZERO.
       01 WS-MAX-MONTHS    PIC 9(3) VALUE 360.
       01 E-MONTH          PIC ZZ9.
       01 E-AMT            PIC ZZZ,ZZZ,ZZ9.99.
       01 E-BAL            PIC ZZZ,ZZZ,ZZ9.99.
       PROCEDURE DIVISION.
       MAIN-PARA.
           ACCEPT WS-BALANCE.
           ACCEPT WS-ANNUAL-RATE.
           ACCEPT WS-PAYMENT.
           DISPLAY "MONTH      INTEREST        BALANCE".
           PERFORM PAY-MONTH UNTIL WS-BALANCE = ZERO
                                OR WS-MONTH >= WS-MAX-MONTHS.
           MOVE WS-TOTAL-INT TO E-AMT.
           DISPLAY "TOTAL INTEREST: " E-AMT.
           MOVE WS-MONTH TO E-MONTH.
           DISPLAY "MONTHS        : " E-MONTH.
           STOP RUN.
       PAY-MONTH.
           ADD 1 TO WS-MONTH.
           COMPUTE WS-INTEREST ROUNDED =
               WS-BALANCE * WS-ANNUAL-RATE / 1200.
           ADD WS-INTEREST TO WS-TOTAL-INT.
           IF WS-PAYMENT - WS-INTEREST >= WS-BALANCE
               MOVE WS-BALANCE TO WS-PRINCIPAL
           ELSE
               COMPUTE WS-PRINCIPAL = WS-PAYMENT - WS-INTEREST
           END-IF.
           SUBTRACT WS-PRINCIPAL FROM WS-BALANCE.
           IF WS-MONTH <= 3 OR WS-BALANCE = ZERO
               MOVE WS-MONTH TO E-MONTH
               MOVE WS-INTEREST TO E-AMT
               MOVE WS-BALANCE TO E-BAL
               DISPLAY E-MONTH "  " E-AMT " " E-BAL
           END-IF.
