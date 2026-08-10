import { course } from './parse';

export const ECON = [
  course('ECON 101', 'Introduction to Microeconomics', 3, `
    LEC A1 | MWF 10:00-10:50 | TORY LB-1   | 287/300
    LEC A2 | TR 12:30-13:50  | TORY 11     | 196/200
    LEC A3 | MWF 14:00-14:50 | BUS 1-10    | 141/150
    LEC A4 | T 18:00-20:50   | HUM L-1     | 88/140
  `),
  course('ECON 102', 'Introduction to Macroeconomics', 3, `
    LEC A1 | MWF 11:00-11:50 | TORY LB-1   | 264/300
    LEC A2 | TR 14:00-15:20  | TORY 11     | 200/200
    LEC A3 | MWF 9:00-9:50   | HUM L-1     | 97/140
  `),
  course('ECON 281', 'Intermediate Microeconomic Theory I', 3, `
    LEC A1 | TR 9:30-10:50   | TORY B-95   | 88/90
    LEC A2 | MWF 13:00-13:50 | BUS 1-9     | 74/90
    LEC A3 | TR 14:00-15:20  | HUM L-3     | 90/90
  `),
  course('ECON 341', 'Money and Banking', 3, `
    LEC A1 | TR 12:30-13:50  | BUS 1-9     | 61/80
    LEC A2 | MWF 12:00-12:50 | TORY B-96   | 80/80
  `),
  course('ECON 353', 'Taxation Policy and Structure', 3, `
    LEC A1 | MWF 15:00-15:50 | TORY 2-58   | 38/50
    LEC A2 | TR 11:00-12:20  | HUM 2-11    | 47/50
  `),
];

export const MATH = [
  course('MATH 125', 'Linear Algebra I', 3, `
    LEC A1 | MWF 8:00-8:50   | CCIS 1-430  | 211/240
    LEC A2 | MWF 12:00-12:50 | CCIS 1-440  | 200/200
    LEC A3 | TR 9:30-10:50   | SAB 3-25    | 74/80
    LEC A4 | TR 15:30-16:50  | ESB 1-31    | 63/90
  `),
  course('MATH 144', 'Calculus for the Mathematical and Physical Sciences I', 3, `
    LEC A1 | MWF 10:00-10:50 | CCIS 1-440  | 200/200
    LEC A2 | MWF 14:00-14:50 | CCIS 1-140  | 131/150
    LEC A3 | TR 11:00-12:20  | ESB 1-31    | 82/90
  `),
  course('MATH 146', 'Calculus for the Mathematical and Physical Sciences II', 3, `
    LEC A1 | MWF 11:00-11:50 | CAB 265     | 102/120
    LEC A2 | TR 14:00-15:20  | SAB 3-25    | 79/80
  `),
  course('MATH 225', 'Linear Algebra II', 3, `
    LEC A1 | MWF 13:00-13:50 | CAB 235     | 81/90
    LEC A2 | TR 12:30-13:50  | CAB 357     | 40/40
  `),
];

export const STAT = [
  course('STAT 151', 'Introduction to Applied Statistics I', 3, `
    LEC A1 | MWF 9:00-9:50   | CCIS 1-140  | 149/150
    LEC A2 | TR 12:30-13:50  | ECHA 1-182  | 108/140
    LEC A3 | MWF 15:00-15:50 | CCIS 1-440  | 167/200
  `),
  course('STAT 252', 'Introduction to Applied Statistics II', 3, `
    LEC A1 | TR 9:30-10:50   | CAB 265     | 111/120
    LEC A2 | MWF 14:00-14:50 | ECHA 1-190  | 92/140
  `),
];

export const ENGG = [
  course('ENGG 100', 'Success in Engineering', 1.1, `
    LEC A1  | W 16:00-16:50   | ETLC 1-001  | 312/350
    LEC A2  | F 9:00-9:50     | ETLC 1-001  | 340/350
    SEM S01 | M 16:00-16:50   | ETLC 5-013  | 38/40  | with LEC A1
    SEM S02 | R 16:00-16:50   | NREF 2-003  | 35/40  | with LEC A1
    SEM S03 | T 8:00-8:50     | ETLC 5-013  | 40/40  | with LEC A2
    SEM S04 | F 15:00-15:50   | NREF 2-003  | 22/40  | with LEC A2
  `),
  course('ENGG 130', 'Engineering Mechanics', 4, `
    LEC A1  | MWF 10:00-10:50 | NREF 1-001  | 149/150
    LEC A2  | TR 8:00-9:20    | NREF 1-001  | 120/150
    LAB H01 | M 14:00-15:50   | DICE 8-207  | 44/48  | with LEC A1
    LAB H02 | R 14:00-15:50   | DICE 8-207  | 48/48  | with LEC A1
    LAB H03 | W 14:00-15:50   | DICE 8-207  | 39/48  | with LEC A1, LEC A2
    LAB H04 | F 13:00-14:50   | DICE 8-207  | 20/48  | with LEC A2
  `),
  course('ENGG 160', 'Introduction to Engineering Design, Communication, and Profession', 2, `
    LEC A1  | M 11:00-11:50   | ETLC 1-013  | 118/140
    LEC A2  | R 13:00-13:50   | NREF 2-001  | 131/140
    LAB H01 | T 14:00-15:50   | ETLC 4-034  | 34/36
    LAB H02 | W 10:00-11:50   | ETLC 4-034  | 36/36
    LAB H03 | F 10:00-11:50   | DICE 6-260  | 25/36
  `),
];
