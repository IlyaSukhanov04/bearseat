import { course } from './parse';

export const CMPUT = [
  course('CMPUT 174', 'Introduction to the Foundations of Computation I', 3, `
    LEC A1  | MWF 9:00-9:50    | CCIS 1-430  | 231/240
    LEC A2  | TR 11:00-12:20   | CCIS 1-440  | 198/200
    LEC A3  | MWF 13:00-13:50  | ETLC 1-001  | 176/200
    LAB D01 | M 14:00-16:50    | CSC 1-53    | 30/30
    LAB D02 | T 14:00-16:50    | CSC 1-53    | 27/30
    LAB D03 | W 14:00-16:50    | CSC 1-53    | 30/30
    LAB D04 | R 14:00-16:50    | CSC 1-53    | 22/30
    LAB D05 | F 14:00-16:50    | CSC 1-53    | 11/30
    LAB D06 | W 17:00-19:50    | CSC 1-59    | 14/30
    LAB D07 | T 8:00-10:50     | CSC 1-59    | 9/30
  `),
  course('CMPUT 175', 'Introduction to the Foundations of Computation II', 3, `
    LEC A1  | MWF 11:00-11:50  | CCIS 1-140  | 142/150
    LEC A2  | TR 14:00-15:20   | ETLC 1-013  | 120/120
    LAB D01 | M 17:00-19:50    | CSC 1-59    | 18/30
    LAB D02 | T 17:00-19:50    | CSC 1-59    | 21/30
    LAB D03 | R 9:30-12:20     | CSC 1-53    | 29/30
    LAB D04 | F 13:00-15:50    | CSC 1-60    | 16/30
  `),
  course('CMPUT 201', 'Practical Programming Methodology', 3, `
    LEC A1  | TR 9:30-10:50    | CCIS 1-140  | 150/150
    LEC A2  | MWF 12:00-12:50  | CSC B-2     | 101/110
    LAB H01 | M 14:00-16:50    | CSC 2-19    | 30/30
    LAB H02 | T 14:00-16:50    | CSC 2-19    | 26/30
    LAB H03 | W 14:00-16:50    | CSC 2-19    | 24/30
    LAB H04 | R 17:00-19:50    | CSC 2-19    | 12/30
    LAB H05 | F 14:00-16:50    | CSC 2-19    | 8/30
  `),
  course('CMPUT 204', 'Algorithms I', 3, `
    LEC A1  | TR 12:30-13:50   | CCIS 1-430  | 172/180
    LEC A2  | MWF 10:00-10:50  | CAB 235     | 90/90
    SEM J01 | M 15:00-15:50    | CAB 243     | 41/45
    SEM J02 | T 16:00-16:50    | CAB 243     | 38/45
    SEM J03 | W 11:00-11:50    | CAB 269     | 45/45
    SEM J04 | R 15:00-15:50    | CAB 269     | 33/45
    SEM J05 | F 12:00-12:50    | CAB 243     | 29/45
  `),
  course('CMPUT 229', 'Computer Organization and Architecture I', 3, `
    LEC A1  | TR 11:00-12:20   | CSC B-2     | 104/110
    LEC B1  | MWF 14:00-14:50  | ETLC 2-002  | 88/100
    LAB D01 | M 17:00-19:50    | CSC 2-29    | 23/28
    LAB D02 | T 17:00-19:50    | CSC 2-29    | 19/28
    LAB D03 | W 17:00-19:50    | CSC 2-29    | 28/28
    LAB D04 | F 9:00-11:50     | CSC 2-29    | 15/28
    LAB D05 | R 14:00-16:50    | CSC 2-29    | 25/28
  `),
  course('CMPUT 272', 'Formal Systems and Logic in Computing Science', 3, `
    LEC A1  | MWF 13:00-13:50  | CCIS 1-140  | 139/150
    LEC A2  | TR 15:30-16:50   | CAB 273     | 84/100
    SEM E01 | M 9:00-11:50     | CAB 281     | 33/40
    SEM E02 | T 12:30-15:20    | CAB 281     | 40/40
    SEM E03 | W 14:00-16:50    | CAB 281     | 36/40
    SEM E04 | R 11:00-13:50    | CAB 281     | 31/40
    SEM E05 | F 14:00-16:50    | CAB 281     | 17/40
  `),
  course('CMPUT 291', 'Introduction to File and Database Management', 3, `
    LEC A1  | TR 14:00-15:20   | CCIS 1-440  | 128/130
    LEC A2  | MWF 15:00-15:50  | CSC B-2     | 71/100
    LAB H01 | M 12:30-13:50    | CSC 1-53    | 30/30
    LAB H02 | W 12:30-13:50    | CSC 1-53    | 28/30
    LAB H03 | F 11:00-12:20    | CSC 1-53    | 25/30
    LAB H04 | T 11:00-12:20    | CSC 1-59    | 22/30
    LAB H05 | R 15:30-16:50    | CSC 1-59    | 19/30
  `),
  course('CMPUT 301', 'Introduction to Software Engineering', 3, `
    LEC A1  | MWF 11:00-11:50  | ETLC 1-007  | 147/160
    LAB D01 | T 14:00-16:50    | CSC 1-59    | 24/24
    LAB D02 | W 17:00-19:50    | CSC 1-60    | 20/24
    LAB D03 | R 14:00-16:50    | CSC 1-60    | 23/24
    LAB D04 | F 14:00-16:50    | CSC 1-59    | 13/24
    LAB D05 | M 14:00-16:50    | CSC 1-59    | 22/24
  `),
  course('CMPUT 302', 'Introduction to Human Computer Interaction', 3, `
    LEC A1  | TR 11:00-12:20   | CSC B-10    | 60/60
    LEC B1  | MWF 9:00-9:50    | CAB 273     | 47/60
    LAB D01 | M 11:00-13:50    | CSC 2-29    | 20/20
    LAB D02 | W 11:00-13:50    | CSC 2-29    | 17/20
    LAB D03 | R 14:00-16:50    | CSC 2-19    | 19/20
    LAB D04 | F 14:00-16:50    | CSC 2-29    | 9/20
  `),
  course('CMPUT 355', 'Games, Puzzles, Algorithms', 3, `
    LEC A1  | TR 12:30-13:50   | CSC B-10    | 58/70
    LEC A2  | MWF 16:00-16:50  | CAB 235     | 31/70
  `),
  course('CMPUT 365', 'Introduction to Reinforcement Learning', 3, `
    LEC A1  | MWF 14:00-14:50  | CCIS 1-160  | 120/120
    LEC A2  | TR 9:30-10:50    | ETLC 1-018  | 86/110
  `),
  course('CMPUT 366', 'Search and Planning in Artificial Intelligence', 3, `
    LEC A1  | TR 15:30-16:50   | CCIS 1-160  | 97/120
    LEC B1  | MWF 10:00-10:50  | CSC B-2     | 80/80
    LAB H01 | M 17:00-19:50    | CSC 2-19    | 18/28
    LAB H02 | W 17:00-19:50    | CSC 2-19    | 27/28
    LAB H03 | F 13:00-15:50    | ETLC 5-005  | 14/28
    LAB H04 | R 12:30-15:20    | ETLC 5-005  | 28/28
  `),
  course('CMPUT 401', 'Software Process and Product Management', 3, `
    LEC A1  | TR 17:00-18:20   | ETLC 1-003  | 62/72
    LAB D01 | W 14:00-16:50    | CSC 2-29    | 21/24
    LAB D02 | F 9:00-11:50     | CSC 1-59    | 18/24
    LAB D03 | M 14:00-16:50    | CSC 2-29    | 23/24
    SEM E01 | T 16:00-16:50    | CSC B-10    | 34/36
    SEM E02 | R 16:00-16:50    | CSC B-10    | 28/36
  `),
];
