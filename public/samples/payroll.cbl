      *================================================================
      * PAYROLL  -  WEEKLY PAY WITH OVERTIME AND TAX BRACKETS
      * WRITTEN IN CLASSIC 1980S STYLE FOR THE NECROMANCER DEMO
      *================================================================
       IDENTIFICATION DIVISION.
       PROGRAM-ID. PAYROLL.
       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01 WS-NAME          PIC X(20).
       01 WS-HOURS         PIC 9(3)V9.
       01 WS-RATE          PIC 9(4)V99.
       01 WS-REG-HOURS     PIC 9(3)V9.
       01 WS-OT-HOURS      PIC 9(3)V9 VALUE ZERO.
       01 WS-GROSS         PIC 9(7)V99 VALUE ZERO.
       01 WS-TAX-RATE      PIC V999.
       01 WS-TAX           PIC 9(7)V99 VALUE ZERO.
       01 WS-NET           PIC 9(7)V99 VALUE ZERO.
       01 WS-OUT           PIC $$$,$$$,$$9.99.
       PROCEDURE DIVISION.
       MAIN-PARA.
           ACCEPT WS-NAME.
           ACCEPT WS-HOURS.
           ACCEPT WS-RATE.
           PERFORM CALC-GROSS.
           PERFORM CALC-TAX.
           COMPUTE WS-NET = WS-GROSS - WS-TAX.
           PERFORM PRINT-SLIP.
           STOP RUN.
       CALC-GROSS.
           IF WS-HOURS > 40
               MOVE 40 TO WS-REG-HOURS
               SUBTRACT 40 FROM WS-HOURS GIVING WS-OT-HOURS
           ELSE
               MOVE WS-HOURS TO WS-REG-HOURS
           END-IF.
           COMPUTE WS-GROSS ROUNDED = WS-REG-HOURS * WS-RATE
                                    + WS-OT-HOURS * WS-RATE * 1.5.
       CALC-TAX.
           EVALUATE TRUE
               WHEN WS-GROSS > 5000
                   MOVE .250 TO WS-TAX-RATE
               WHEN WS-GROSS > 2000
                   MOVE .180 TO WS-TAX-RATE
               WHEN WS-GROSS > 800
                   MOVE .100 TO WS-TAX-RATE
               WHEN OTHER
                   MOVE ZERO TO WS-TAX-RATE
           END-EVALUATE.
           COMPUTE WS-TAX ROUNDED = WS-GROSS * WS-TAX-RATE.
       PRINT-SLIP.
           DISPLAY "EMPLOYEE : " WS-NAME.
           DISPLAY "HOURS    : " WS-HOURS "  OVERTIME: " WS-OT-HOURS.
           MOVE WS-GROSS TO WS-OUT.
           DISPLAY "GROSS    : " WS-OUT.
           MOVE WS-TAX TO WS-OUT.
           DISPLAY "TAX      : " WS-OUT.
           MOVE WS-NET TO WS-OUT.
           DISPLAY "NET PAY  : " WS-OUT.
