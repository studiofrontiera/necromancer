      *================================================================
      * BANK  -  DAILY TRANSACTIONS WITH OVERDRAFT FEE
      *================================================================
       IDENTIFICATION DIVISION.
       PROGRAM-ID. BANK.
       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01 WS-BALANCE       PIC S9(9)V99.
       01 WS-CODE          PIC X(3).
       01 WS-AMOUNT        PIC 9(7)V99.
       01 WS-COUNT         PIC 9(4) VALUE ZERO.
       01 WS-FEES          PIC 9(5)V99 VALUE ZERO.
       01 WS-FEE           PIC 9(3)V99 VALUE 35.00.
       01 WS-DONE          PIC X VALUE "N".
       01 E-BAL            PIC -ZZZ,ZZZ,ZZ9.99.
       PROCEDURE DIVISION.
       MAIN-PARA.
           ACCEPT WS-BALANCE.
           PERFORM UNTIL WS-DONE = "Y"
               ACCEPT WS-CODE
               EVALUATE WS-CODE
                   WHEN "DEP"
                       ACCEPT WS-AMOUNT
                       ADD WS-AMOUNT TO WS-BALANCE
                       ADD 1 TO WS-COUNT
                   WHEN "WDR"
                       ACCEPT WS-AMOUNT
                       PERFORM WITHDRAW
                   WHEN "END"
                       MOVE "Y" TO WS-DONE
                   WHEN OTHER
                       DISPLAY "REJECTED CODE: " WS-CODE
               END-EVALUATE
           END-PERFORM.
           MOVE WS-BALANCE TO E-BAL.
           DISPLAY "TRANSACTIONS : " WS-COUNT.
           DISPLAY "FEES CHARGED : " WS-FEES.
           DISPLAY "FINAL BALANCE: " E-BAL.
           STOP RUN.
       WITHDRAW.
           SUBTRACT WS-AMOUNT FROM WS-BALANCE.
           ADD 1 TO WS-COUNT.
           IF WS-BALANCE < 0
               SUBTRACT WS-FEE FROM WS-BALANCE
               ADD WS-FEE TO WS-FEES
               DISPLAY "OVERDRAFT FEE APPLIED, BALANCE " WS-BALANCE
           END-IF.
