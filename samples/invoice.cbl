      *================================================================
      * INVOICE  -  LINE ITEMS, CUSTOMER DISCOUNT AND 19% IVA
      *================================================================
       IDENTIFICATION DIVISION.
       PROGRAM-ID. INVOICE.
       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01 WS-CUST-TYPE     PIC X.
       01 WS-LINES         PIC 99.
       01 WS-I             PIC 99.
       01 WS-QTY           PIC 9(5).
       01 WS-PRICE         PIC 9(7)V99.
       01 WS-LINE-AMT      PIC 9(9)V99.
       01 WS-SUBTOTAL      PIC 9(9)V99 VALUE ZERO.
       01 WS-DISC-PCT      PIC 99 VALUE ZERO.
       01 WS-DISCOUNT      PIC 9(9)V99 VALUE ZERO.
       01 WS-NET           PIC 9(9)V99.
       01 WS-IVA           PIC 9(9)V99.
       01 WS-TOTAL         PIC 9(9)V99.
       01 E-AMT            PIC ZZZ,ZZZ,ZZ9.99.
       PROCEDURE DIVISION.
       MAIN-PARA.
           ACCEPT WS-CUST-TYPE.
           ACCEPT WS-LINES.
           PERFORM READ-LINE VARYING WS-I FROM 1 BY 1
               UNTIL WS-I > WS-LINES.
           PERFORM APPLY-DISCOUNT.
           COMPUTE WS-NET = WS-SUBTOTAL - WS-DISCOUNT.
           COMPUTE WS-IVA ROUNDED = WS-NET * 0.19.
           ADD WS-NET WS-IVA GIVING WS-TOTAL.
           MOVE WS-SUBTOTAL TO E-AMT.
           DISPLAY "SUBTOTAL   " E-AMT.
           MOVE WS-DISCOUNT TO E-AMT.
           DISPLAY "DISCOUNT " WS-DISC-PCT "% " E-AMT.
           MOVE WS-IVA TO E-AMT.
           DISPLAY "IVA 19%    " E-AMT.
           MOVE WS-TOTAL TO E-AMT.
           DISPLAY "TOTAL      " E-AMT.
           STOP RUN.
       READ-LINE.
           ACCEPT WS-QTY.
           ACCEPT WS-PRICE.
           MULTIPLY WS-QTY BY WS-PRICE GIVING WS-LINE-AMT.
           ADD WS-LINE-AMT TO WS-SUBTOTAL.
       APPLY-DISCOUNT.
           IF WS-CUST-TYPE = "A"
               MOVE 15 TO WS-DISC-PCT
           ELSE
               IF WS-CUST-TYPE = "B" AND WS-SUBTOTAL > 100000
                   MOVE 10 TO WS-DISC-PCT
               ELSE
                   IF WS-SUBTOTAL > 500000
                       MOVE 5 TO WS-DISC-PCT
                   END-IF
               END-IF
           END-IF.
           COMPUTE WS-DISCOUNT ROUNDED =
               WS-SUBTOTAL * WS-DISC-PCT / 100.
