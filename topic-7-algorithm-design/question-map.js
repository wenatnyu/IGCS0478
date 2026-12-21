// PMT compilation numbers, PDF pages and revision filters.
// Fields: number, label, question start, answer start, skills, errors, question end, answer end.
// Q80 starts on MS 40 despite the text-layer tag on 39. MS 7 is unrelated to the supplied Q7(a–c).
(() => {
  const items = [
    [1, "Match the validation checks", 2, 2, ["Validation & verification"], ["Wrong check or term"], 2, 2],
    [2, "Validation or verification?", 2, 2, ["Validation & verification"], ["Wrong check or term"], 2, 2],
    [3, "Checks and library routines", 3, 3, ["Validation & verification", "Subroutines"], ["Wrong check or term"], 3, 3],
    [4, "Registration details", 4, 4, ["Validation & verification"], ["Wrong check or term"], 4, 4],
    [5, "Describe two data checks", 5, 4, ["Validation & verification"], ["Wrong check or term"], 5, 4],
    [6, "Data-entry checks", 6, 5, ["Validation & verification"], ["Wrong check or term"], 6, 5],
    [7, "Store 50 valid values", 7, 6, ["Validation & verification", "Find & fix errors", "Selection & iteration", "Arrays"], ["Wrong check or term", "Loop or stopping rule", "Index or swap"], 8, 6],
    [8, "Validation and verification examples", 9, 8, ["Validation & verification"], ["Wrong check or term"], 9, 8],
    [9, "Classify input checks", 9, 8, ["Validation & verification"], ["Wrong check or term"], 9, 8],
    [10, "Validation descriptions", 10, 9, ["Validation & verification"], ["Wrong check or term"], 10, 9],
    [11, "Subroutines", 10, 9, ["Subroutines"], ["Wrong check or term"], 10, 9],
    [12, "Structure diagrams", 11, 9, ["Solution design"], ["Wrong check or term"], 11, 9],
    [13, "Compare input checks", 11, 10, ["Validation & verification"], ["Wrong check or term"], 11, 10],
    [14, "Postcode format", 12, 10, ["Validation & verification", "Test data"], ["Wrong check or term"], 12, 10],
    [15, "Subroutine statements", 13, 11, ["Subroutines"], ["Wrong check or term"], 13, 11],
    [16, "Match definitions", 13, 11, ["Subroutines", "Validation & verification"], ["Wrong check or term"], 13, 11],
    [17, "Classify checking methods", 14, 12, ["Validation & verification"], ["Wrong check or term"], 14, 12],
    [18, "Measurement boundaries", 15, 12, ["Test data", "Validation & verification"], ["Wrong check or term", "Boundary or condition"], 15, 12],
    [19, "Validation or verification statements", 16, 13, ["Validation & verification"], ["Wrong check or term"], 16, 13],
    [20, "Integer range 1–100", 16, 13, ["Test data"], ["Wrong check or term", "Boundary or condition"], 16, 13],
    [21, "Email test cases", 17, 13, ["Test data", "Validation & verification"], ["Wrong check or term", "Boundary or condition"], 17, 13],
    [22, "Test-data categories", 18, 14, ["Test data"], ["Wrong check or term", "Boundary or condition"], 18, 14],
    [23, "PIN rules", 19, 14, ["Validation & verification"], ["Wrong check or term"], 19, 14],
    [24, "Match programming concepts", 20, 15, ["Selection & iteration", "Totals & counts"], ["Wrong check or term"], 20, 15],
    [25, "Verify stock entries", 20, 15, ["Validation & verification"], ["Wrong check or term"], 20, 15],
    [26, "Valid test input", 20, 15, ["Test data"], ["Wrong check or term", "Boundary or condition"], 20, 15],
    [27, "Check digits", 21, 16, ["Validation & verification"], ["Wrong check or term"], 22, 16],
    [28, "Life cycle and decomposition", 23, 16, ["Development cycle", "Solution design"], ["Wrong check or term"], 23, 16],
    [29, "Identify a data structure", 24, 17, ["Data & identifiers", "Arrays"], ["Wrong check or term"], 24, 17],
    [30, "Integer range 30–200", 24, 17, ["Test data", "Validation & verification"], ["Wrong check or term", "Boundary or condition"], 24, 17],
    [31, "First stage of development", 25, 17, ["Development cycle"], ["Wrong check or term"], 25, 17],
    [32, "Represent a design", 26, 17, ["Solution design"], ["Wrong check or term"], 26, 17],
    [33, "Measurement and double entry", 26, 18, ["Validation & verification"], ["Wrong check or term"], 26, 18],
    [34, "Verification methods", 27, 18, ["Validation & verification"], ["Wrong check or term"], 27, 18],
    [35, "Validate a length", 27, 19, ["Validation & verification"], ["Wrong check or term", "Boundary or condition", "Loop or stopping rule"], 28, 19],
    [36, "Data storage", 29, 20, ["Data & identifiers"], ["Wrong check or term"], 29, 20],
    [37, "Abstraction and analysis", 29, 20, ["Development cycle", "Solution design"], ["Wrong check or term"], 29, 20],
    [38, "Rope price and dry run", 30, 21, ["Flowcharts", "Trace tables", "Test data", "Validation & verification"], ["Wrong check or term", "Boundary or condition", "Trace or output"], 31, 21],
    [39, "Purpose of verification", 32, 22, ["Validation & verification"], ["Wrong check or term"], 32, 22],
    [40, "Date format and tests", 32, 22, ["Test data", "Validation & verification"], ["Wrong check or term", "Boundary or condition"], 32, 22],
    [41, "Identify a verification check", 33, 22, ["Validation & verification"], ["Wrong check or term"], 33, 22],
    [42, "Book theatre seats", 33, 23, ["Test data", "Validation & verification"], ["Wrong check or term", "Boundary or condition"], 34, 23],
    [43, "Email format", 34, 23, ["Validation & verification"], ["Wrong check or term"], 34, 23],
    [44, "Solution design", 35, 23, ["Solution design"], ["Wrong check or term"], 35, 23],
    [45, "Analysis tasks", 35, 23, ["Development cycle"], ["Wrong check or term"], 35, 23],
    [46, "Integer range 1–80", 35, 24, ["Test data"], ["Wrong check or term", "Boundary or condition"], 35, 24],
    [47, "Verification check", 36, 24, ["Validation & verification"], ["Wrong check or term"], 36, 24],
    [48, "Development stages", 36, 24, ["Development cycle"], ["Wrong check or term"], 36, 24],
    [49, "Design methods", 36, 24, ["Solution design"], ["Wrong check or term"], 36, 24],
    [50, "Represent a solution", 37, 25, ["Solution design"], ["Wrong check or term"], 37, 25],
    [51, "Selection statement", 37, 25, ["Selection & iteration"], ["Wrong check or term"], 37, 25],
    [52, "Life cycle and analysis", 38, 25, ["Development cycle"], ["Wrong check or term"], 38, 25],
    [53, "Explain verification", 38, 26, ["Validation & verification"], ["Wrong check or term"], 38, 26],
    [54, "Classify test data", 38, 26, ["Test data"], ["Wrong check or term", "Boundary or condition"], 38, 26],
    [55, "Identify validation", 39, 27, ["Validation & verification"], ["Wrong check or term"], 39, 27],
    [56, "Design method", 39, 27, ["Solution design"], ["Wrong check or term"], 39, 27],
    [57, "Development stages", 39, 27, ["Development cycle"], ["Wrong check or term", "Trace or output"], 39, 27],
    [58, "Repair a minimum routine", 41, 29, ["Find & fix errors", "Minimum & maximum"], ["Loop or stopping rule", "Count, total or extrema"], 41, 29],
    [59, "Variables and constants", 41, 29, ["Data & identifiers"], ["Wrong check or term"], 41, 29],
    [60, "Find the largest number", 42, 29, ["Find & fix errors", "Minimum & maximum"], ["Loop or stopping rule", "Count, total or extrema"], 42, 29],
    [61, "Identify programming concepts", 43, 30, ["Selection & iteration", "Totals & counts"], ["Wrong check or term"], 43, 30],
    [62, "Average 50 inputs", 44, 31, ["Find & fix errors", "Totals & counts"], ["Loop or stopping rule", "Count, total or extrema"], 44, 31],
    [63, "Melon weights", 45, 32, ["Test data"], ["Boundary or condition"], 45, 32],
    [64, "Conditional statements", 45, 32, ["Selection & iteration"], ["Wrong check or term"], 45, 32],
    [65, "Average positive numbers", 46, 32, ["Find & fix errors", "Totals & counts"], ["Loop or stopping rule", "Count, total or extrema"], 46, 32],
    [66, "Play area restrictions", 47, 33, ["Test data"], ["Boundary or condition"], 47, 33],
    [67, "Minimum to maximum", 48, 33, ["Minimum & maximum"], ["Loop or stopping rule", "Count, total or extrema"], 48, 33],
    [68, "Improve the running total", 49, 34, ["Totals & counts"], ["Loop or stopping rule", "Count, total or extrema", "Trace or output"], 49, 34],
    [69, "Inside or outside a range", 50, 34, ["Test data", "Validation & verification", "Find & fix errors", "Totals & counts"], ["Boundary or condition", "Count, total or extrema"], 51, 34],
    [70, "Zero as a terminator", 52, 35, ["Find & fix errors", "Totals & counts"], ["Boundary or condition", "Loop or stopping rule", "Count, total or extrema"], 52, 35],
    [71, "Totals and averages", 53, 35, ["Find & fix errors", "Totals & counts"], ["Loop or stopping rule", "Count, total or extrema"], 53, 35],
    [72, "Largest of three", 54, 36, ["Flowcharts", "Test data", "Minimum & maximum"], ["Boundary or condition", "Count, total or extrema"], 54, 36],
    [73, "Sum 100 values", 55, 37, ["Find & fix errors", "Selection & iteration", "Totals & counts"], ["Loop or stopping rule", "Count, total or extrema"], 55, 37],
    [74, "Filter 80 numbers", 56, 37, ["Validation & verification", "Find & fix errors", "Totals & counts", "Arrays"], ["Boundary or condition", "Loop or stopping rule", "Index or swap"], 56, 37],
    [75, "Input controls repetition", 57, 38, ["Flowcharts", "Totals & counts"], ["Loop or stopping rule", "Count, total or extrema", "Trace or output"], 57, 38],
    [76, "Positive and zero counts", 58, 38, ["Flowcharts", "Test data", "Totals & counts"], ["Boundary or condition", "Loop or stopping rule", "Count, total or extrema"], 58, 38],
    [77, "Count or total?", 59, 38, ["Totals & counts"], ["Wrong check or term", "Count, total or extrema"], 59, 38],
    [78, "Weight test cases", 59, 39, ["Test data"], ["Boundary or condition"], 59, 39],
    [79, "Total an array", 60, 39, ["Totals & counts", "Arrays"], ["Loop or stopping rule", "Index or swap", "Count, total or extrema", "Trace or output"], 60, 39],
    [80, "Retry large inputs", 61, 40, ["Validation & verification", "Selection & iteration", "Algorithm purpose"], ["Boundary or condition", "Loop or stopping rule"], 61, 40],
    [81, "Change a loop", 62, 41, ["Selection & iteration", "Totals & counts", "Algorithm purpose"], ["Loop or stopping rule", "Count, total or extrema", "Trace or output"], 62, 41],
    [82, "Product of the two largest", 63, 42, ["Test data", "Minimum & maximum"], ["Boundary or condition", "Count, total or extrema"], 63, 42],
    [83, "Mean height", 64, 42, ["Find & fix errors", "Totals & counts", "Algorithm purpose"], ["Loop or stopping rule", "Count, total or extrema", "Trace or output"], 64, 42],
    [84, "Largest and smallest", 65, 43, ["Find & fix errors", "Totals & counts", "Minimum & maximum"], ["Loop or stopping rule", "Count, total or extrema"], 66, 43],
    [85, "Reject items by weight", 67, 44, ["Find & fix errors", "Totals & counts"], ["Boundary or condition", "Loop or stopping rule", "Count, total or extrema"], 68, 44],
    [86, "Calculate a mean", 69, 45, ["Selection & iteration", "Totals & counts"], ["Loop or stopping rule", "Count, total or extrema"], 70, 45],
    [87, "Random numbers", 71, 45, ["Totals & counts", "Random numbers", "Find & fix errors"], ["Trace or output"], 71, 45],
    [88, "Fruit baskets", 72, 46, ["Totals & counts"], ["Wrong check or term", "Count, total or extrema"], 72, 46],
    [89, "Nested decisions", 73, 46, ["Selection & iteration"], ["Boundary or condition"], 73, 46],
    [90, "Fill an array", 74, 47, ["Validation & verification", "Find & fix errors", "Selection & iteration", "Arrays"], ["Loop or stopping rule", "Index or swap", "Trace or output"], 74, 47],
    [91, "Student marks and ties", 75, 47, ["Find & fix errors", "Totals & counts", "Minimum & maximum", "Arrays"], ["Index or swap", "Count, total or extrema", "Trace or output"], 76, 47],
    [92, "Match pseudocode", 77, 48, ["Selection & iteration", "Totals & counts"], ["Wrong check or term"], 77, 48],
    [93, "Validation loop", 78, 48, ["Validation & verification", "Find & fix errors", "Selection & iteration"], ["Boundary or condition", "Loop or stopping rule"], 78, 48],
    [94, "Variables and constants", 79, 49, ["Data & identifiers"], ["Wrong check or term"], 79, 49],
    [95, "Weight and bag count", 79, 49, ["Find & fix errors", "Selection & iteration", "Totals & counts"], ["Loop or stopping rule", "Count, total or extrema", "Trace or output"], 81, 49],
    [96, "Test a validation loop", 82, 50, ["Test data", "Validation & verification"], ["Boundary or condition"], 82, 50],
    [97, "Freezer temperature", 83, 50, ["Validation & verification", "Find & fix errors", "Selection & iteration", "Totals & counts"], ["Boundary or condition", "Loop or stopping rule"], 84, 50],
    [98, "Marks and grades", 85, 51, ["Selection & iteration", "Arrays", "Algorithm purpose"], ["Index or swap", "Trace or output"], 86, 51],
    [99, "Test size and extrema", 87, 52, ["Test data", "Minimum & maximum"], ["Boundary or condition", "Loop or stopping rule", "Count, total or extrema"], 88, 52],
    [100, "Score processing", 89, 53, ["Find & fix errors", "Totals & counts", "Arrays"], ["Loop or stopping rule", "Index or swap", "Count, total or extrema", "Trace or output"], 90, 53],
    [101, "Generate random integers", 91, 54, ["Find & fix errors", "Selection & iteration", "Arrays", "Random numbers"], ["Loop or stopping rule", "Index or swap"], 91, 54],
    [102, "Repair a calculator", 92, 55, ["Find & fix errors", "Selection & iteration", "Validation & verification"], ["Boundary or condition", "Loop or stopping rule"], 93, 56],
    [103, "Password checks", 94, 57, ["Validation & verification", "Find & fix errors", "Test data"], ["Boundary or condition", "Trace or output"], 95, 57],
    [104, "Explain constants", 96, 57, ["Data & identifiers"], ["Wrong check or term"], 96, 57],
    [105, "Frequency counts", 97, 58, ["Totals & counts", "Arrays", "Validation & verification"], ["Loop or stopping rule", "Index or swap", "Count, total or extrema", "Trace or output"], 99, 58],
    [106, "Split marks into arrays", 100, 59, ["Find & fix errors", "Arrays"], ["Boundary or condition", "Loop or stopping rule", "Index or swap"], 102, 60],
    [107, "Readings and frequencies", 103, 61, ["Totals & counts", "Arrays", "Validation & verification"], ["Loop or stopping rule", "Index or swap", "Count, total or extrema", "Trace or output"], 105, 61],
    [108, "Total positive inputs", 106, 62, ["Find & fix errors", "Totals & counts"], ["Loop or stopping rule", "Count, total or extrema"], 107, 62],
    [109, "Check digit algorithm", 108, 63, ["Validation & verification", "Find & fix errors", "Selection & iteration", "Totals & counts"], ["Loop or stopping rule", "Trace or output"], 109, 63],
    [110, "Total and mean", 110, 64, ["Find & fix errors", "Selection & iteration", "Totals & counts"], ["Loop or stopping rule", "Count, total or extrema"], 111, 64],
    [111, "Bubble sort on names", 112, 65, ["Search & sort", "Arrays", "Algorithm purpose"], ["Index or swap"], 113, 65],
    [112, "Linear search for cities by country", 114, 66, ["Search & sort", "Find & fix errors", "Arrays"], ["Index or swap", "Trace or output"], 115, 66],
    [113, "Meaningful constants", 115, 67, ["Data & identifiers"], ["Wrong check or term"], 115, 67],
    [114, "Linear search through password history", 116, 68, ["Flowcharts", "Search & sort", "Validation & verification", "Find & fix errors", "Arrays"], ["Boundary or condition", "Loop or stopping rule", "Index or swap"], 117, 68],
    [115, "Random sample mean", 118, 69, ["Find & fix errors", "Totals & counts", "Random numbers", "Validation & verification"], ["Loop or stopping rule", "Count, total or extrema", "Trace or output"], 119, 69],
    [116, "CASE selection", 120, 70, ["Selection & iteration"], ["Boundary or condition", "Trace or output"], 120, 70],
    [117, "Read a text file", 121, 70, ["File handling"], ["Trace or output"], 121, 70],
    [118, "Product codes", 122, 71, ["Validation & verification"], ["Boundary or condition"], 123, 71],
    [119, "Sentinel and total", 124, 72, ["Selection & iteration", "Totals & counts"], ["Loop or stopping rule", "Count, total or extrema", "Trace or output"], 124, 72],
    [120, "Array extrema", 125, 73, ["Find & fix errors", "Selection & iteration", "Minimum & maximum", "Arrays"], ["Loop or stopping rule", "Index or swap", "Count, total or extrema"], 125, 73],
    [121, "Two-dimensional records", 126, 74, ["Find & fix errors", "Arrays"], ["Loop or stopping rule", "Index or swap", "Trace or output"], 128, 74],
    [122, "Zeros and non-zero values", 129, 75, ["Data & identifiers", "Totals & counts", "Arrays"], ["Loop or stopping rule", "Index or swap", "Count, total or extrema", "Trace or output"], 130, 75],
    [123, "Password flowchart", 131, 76, ["Flowcharts", "Validation & verification", "File handling"], ["Boundary or condition", "Trace or output"], 132, 76],
    [124, "Symbols and validation loop", 133, 77, ["Flowcharts", "Validation & verification", "Selection & iteration", "Totals & counts"], ["Boundary or condition", "Loop or stopping rule", "Count, total or extrema", "Trace or output"], 134, 78],
    [125, "Repair a bubble sort", 135, 79, ["Search & sort", "Find & fix errors", "Arrays"], ["Loop or stopping rule", "Index or swap"], 136, 79],
    [126, "Test a range check", 137, 80, ["Test data", "Validation & verification"], ["Boundary or condition"], 137, 80],
    [127, "DIV and hexadecimal", 139, 82, ["Trace tables", "Algorithm purpose"], ["Trace or output"], 140, 82],
    [128, "Barcode check digit", 141, 83, ["Trace tables", "Validation & verification", "Arrays"], ["Trace or output"], 142, 83],
    [129, "Arithmetic operators", 143, 84, ["Trace tables", "Selection & iteration"], ["Loop or stopping rule", "Trace or output"], 143, 84],
    [130, "Fibonacci sequence", 144, 85, ["Trace tables"], ["Loop or stopping rule", "Trace or output"], 144, 85],
    [131, "Count passing marks", 145, 86, ["Trace tables", "Totals & counts", "Algorithm purpose"], ["Index or swap", "Count, total or extrema", "Trace or output"], 145, 86],
    [132, "Binary search trace · extension", 146, 87, ["Search & sort", "Trace tables", "Arrays", "Algorithm purpose"], ["Index or swap", "Trace or output"], 146, 87],
    [133, "Prime numbers", 147, 88, ["Trace tables"], ["Trace or output"], 147, 88],
    [134, "Descending bubble sort", 148, 89, ["Search & sort", "Trace tables", "Arrays", "Algorithm purpose"], ["Index or swap", "Trace or output"], 148, 89],
    [135, "Password attempts", 149, 90, ["Trace tables", "Validation & verification"], ["Boundary or condition", "Trace or output"], 150, 90],
    [136, "First and last digits", 151, 91, ["Trace tables", "Algorithm purpose"], ["Trace or output"], 152, 91],
    [137, "Filter numbers", 153, 92, ["Trace tables", "Algorithm purpose"], ["Index or swap", "Trace or output"], 154, 92],
    [138, "Parcel weights", 155, 93, ["Flowcharts", "Trace tables", "Totals & counts"], ["Boundary or condition", "Loop or stopping rule", "Count, total or extrema", "Trace or output"], 156, 93],
    [139, "Six digits and MOD", 157, 94, ["Flowcharts", "Trace tables", "Algorithm purpose", "Validation & verification", "Find & fix errors"], ["Trace or output"], 158, 94],
    [140, "Parcel weights", 159, 95, ["Flowcharts", "Trace tables", "Totals & counts"], ["Boundary or condition", "Loop or stopping rule", "Count, total or extrema", "Trace or output"], 160, 95],
    [141, "Convert to binary", 161, 96, ["Flowcharts", "Trace tables", "Algorithm purpose"], ["Trace or output"], 162, 96],
    [142, "Rider heights", 163, 97, ["Flowcharts", "Trace tables", "Totals & counts"], ["Boundary or condition", "Count, total or extrema", "Trace or output"], 164, 97],
    [143, "Paint tins", 165, 97, ["Flowcharts", "Trace tables"], ["Trace or output"], 165, 97],
    [144, "Roller coaster", 166, 98, ["Flowcharts", "Trace tables", "Totals & counts"], ["Boundary or condition", "Count, total or extrema", "Trace or output"], 167, 98],
    [145, "Giving change", 168, 98, ["Flowcharts", "Trace tables"], ["Trace or output"], 169, 98],
    [146, "Repeated division", 170, 99, ["Flowcharts", "Trace tables"], ["Trace or output"], 171, 99],
    [147, "Fahrenheit conversions", 172, 100, ["Flowcharts", "Trace tables", "Minimum & maximum"], ["Loop or stopping rule", "Count, total or extrema", "Trace or output"], 173, 100],
    [148, "Load a trailer", 174, 101, ["Flowcharts", "Trace tables", "Totals & counts"], ["Boundary or condition", "Count, total or extrema", "Trace or output"], 175, 101],
    [149, "Temperature range", 176, 102, ["Flowcharts", "Trace tables", "Minimum & maximum"], ["Loop or stopping rule", "Count, total or extrema", "Trace or output"], 177, 102],
    [150, "Alphabetical bubble sort", 178, 103, ["Flowcharts", "Search & sort", "Trace tables", "Arrays", "Algorithm purpose"], ["Index or swap", "Trace or output"], 179, 103],
    [151, "Rice sacks", 180, 104, ["Flowcharts", "Trace tables", "Totals & counts"], ["Boundary or condition", "Count, total or extrema", "Trace or output"], 181, 104],
    [152, "Draw a counting loop", 182, 105, ["Flowcharts", "Selection & iteration", "Totals & counts"], ["Loop or stopping rule", "Count, total or extrema"], 182, 105],
    [153, "Maximum of ten", 183, 106, ["Flowcharts", "Trace tables", "Minimum & maximum"], ["Count, total or extrema", "Trace or output"], 184, 106],
    [154, "Algorithm terminology", 185, 107, ["Solution design", "Subroutines", "Flowcharts", "Trace tables"], ["Wrong check or term"], 185, 107],
    [155, "DIV and factors", 186, 108, ["Flowcharts", "Trace tables", "Algorithm purpose"], ["Trace or output"], 187, 108],
    [156, "Pool checks", 188, 109, ["Flowcharts", "Trace tables", "Find & fix errors"], ["Boundary or condition", "Trace or output"], 190, 109],
    [157, "Examination marks", 191, 110, ["Flowcharts", "Trace tables", "Totals & counts"], ["Loop or stopping rule", "Count, total or extrema", "Trace or output"], 191, 110],
    [158, "Tyre tread depth", 192, 111, ["Flowcharts", "Trace tables", "Totals & counts"], ["Boundary or condition", "Count, total or extrema", "Trace or output"], 193, 111],
    [159, "Design representations", 194, 112, ["Flowcharts", "Solution design", "Subroutines"], ["Wrong check or term"], 194, 112],
    [160, "Draw and explain symbols", 195, 113, ["Flowcharts"], ["Wrong check or term"], 195, 113],
    [161, "Division and filtering", 196, 114, ["Flowcharts", "Trace tables", "Algorithm purpose"], ["Loop or stopping rule", "Trace or output"], 197, 114],
    [162, "Points won and lost", 198, 114, ["Flowcharts", "Trace tables"], ["Loop or stopping rule", "Trace or output"], 199, 114],
    [163, "Decision and process", 200, 115, ["Flowcharts"], ["Wrong check or term"], 200, 115],
    [164, "Check-digit validation", 201, 115, ["Flowcharts", "Trace tables", "Validation & verification", "Algorithm purpose"], ["Loop or stopping rule", "Trace or output"], 202, 115],
    [165, "Input and decision symbols", 202, 116, ["Flowcharts"], ["Wrong check or term"], 202, 116],
    [166, "Multiple or factor", 203, 116, ["Flowcharts", "Trace tables", "Algorithm purpose"], ["Loop or stopping rule", "Trace or output"], 204, 116],
    [167, "Accept or reject", 205, 117, ["Flowcharts", "Trace tables", "Algorithm purpose"], ["Boundary or condition", "Loop or stopping rule", "Trace or output"], 206, 117],
    [168, "Statements and symbols", 207, 117, ["Flowcharts", "Selection & iteration", "Totals & counts"], ["Wrong check or term"], 207, 117],
    [169, "Choose an operation", 208, 118, ["Flowcharts", "Trace tables", "Algorithm purpose"], ["Loop or stopping rule", "Trace or output"], 209, 118],
    [170, "Class examination marks", 210, 119, ["Flowcharts", "Trace tables", "Totals & counts"], ["Loop or stopping rule", "Count, total or extrema", "Trace or output"], 211, 119],
    [171, "Two running totals", 212, 119, ["Flowcharts", "Trace tables", "Totals & counts"], ["Loop or stopping rule", "Count, total or extrema", "Trace or output"], 213, 119],
    [172, "Extra help", 214, 120, ["Flowcharts", "Trace tables", "Totals & counts"], ["Loop or stopping rule", "Count, total or extrema", "Trace or output"], 215, 120],
    [173, "Correct the results flowchart", 216, 121, ["Flowcharts", "Validation & verification", "Find & fix errors", "Arrays"], ["Boundary or condition", "Loop or stopping rule", "Count, total or extrema"], 217, 121],
    [174, "Complete the total", 218, 122, ["Flowcharts", "Totals & counts"], ["Loop or stopping rule", "Count, total or extrema"], 218, 122],
    [175, "Bread stocks", 219, 123, ["Flowcharts", "Trace tables", "Totals & counts", "Find & fix errors"], ["Loop or stopping rule", "Count, total or extrema", "Trace or output"], 220, 123],
    [176, "Hundreds, tens and units", 221, 124, ["Flowcharts", "Trace tables"], ["Trace or output"], 223, 124],
    [177, "Wheelbarrow sales", 224, 125, ["Flowcharts", "Trace tables", "Totals & counts"], ["Loop or stopping rule", "Count, total or extrema", "Trace or output"], 225, 125],
    [178, "Linear search in the phonetic alphabet", 226, 126, ["Flowcharts", "Search & sort", "Trace tables", "Arrays"], ["Index or swap", "Trace or output"], 228, 126],
    [179, "Ascending bubble sort", 229, 127, ["Flowcharts", "Search & sort", "Trace tables", "Arrays", "Algorithm purpose"], ["Index or swap", "Trace or output"], 230, 127],
    [180, "Multiples and a sentinel", 231, 128, ["Flowcharts", "Trace tables", "Totals & counts", "Algorithm purpose"], ["Loop or stopping rule", "Trace or output"], 232, 128],
    [181, "Grouped averages", 233, 129, ["Flowcharts", "Trace tables", "Totals & counts", "Algorithm purpose"], ["Loop or stopping rule", "Count, total or extrema", "Trace or output"], 234, 129],
    [182, "Quality checks", 235, 130, ["Flowcharts", "Trace tables", "Totals & counts"], ["Boundary or condition", "Count, total or extrema", "Trace or output"], 237, 130],
    [183, "Bubble sort and median", 238, 131, ["Flowcharts", "Search & sort", "Trace tables", "Arrays"], ["Index or swap", "Trace or output"], 240, 131],
    [184, "Descending bubble sort", 241, 132, ["Flowcharts", "Search & sort", "Trace tables", "Arrays"], ["Index or swap", "Trace or output"], 243, 132],
    [185, "Statistics and identifiers", 244, 133, ["Flowcharts", "Trace tables", "Data & identifiers", "Totals & counts", "Minimum & maximum", "Algorithm purpose"], ["Count, total or extrema", "Trace or output"], 246, 133],
    [186, "Correct a temperature test", 246, 134, ["Trace tables", "Validation & verification", "Find & fix errors"], ["Boundary or condition", "Trace or output"], 248, 134],
    [187, "Factorial trace", 249, 135, ["Trace tables", "Algorithm purpose", "Find & fix errors"], ["Loop or stopping rule", "Trace or output"], 250, 135],
    [188, "Password rules", 251, 136, ["Trace tables", "Validation & verification"], ["Boundary or condition", "Index or swap", "Trace or output"], 252, 136]
  ];
  const find = id => document.getElementById(id);
  const skill = find('qp-skill'), error = find('qp-error'), search = find('qp-find');
  const prior = find('qp-prev'), next = find('qp-next');
  const size = 8;
  let offset = 0;
  for (const [filter, index] of [[skill, 4], [error, 5]]) {
    for (const label of [...new Set(items.flatMap(row => row[index]))].sort()) {
      filter.add(new Option(label, label));
    }
  }
  const aliases = {
    'Algorithm purpose': '算法目的 算法功能',
    'Arrays': '数组',
    'Data & identifiers': '标识符 变量 常量 数据类型',
    'Development cycle': 'program development life cycle 开发周期 生命周期',
    'File handling': '文件 文件读写',
    'Find & fix errors': 'debug debugging 纠错 改错 查错',
    'Flowcharts': 'flow chart 流程图',
    'Minimum & maximum': 'extrema 最大值 最小值 最值',
    'Random numbers': '随机数',
    'Search & sort': '查找 搜索 排序',
    'Selection & iteration': 'loops 分支 选择 循环 迭代',
    'Solution design': '算法设计 方案设计',
    'Subroutines': '子程序 库函数',
    'Test data': '测试数据',
    'Totals & counts': 'sum 求和 累加 计数',
    'Trace tables': 'dry run dry-run 追踪表 跟踪表',
    'Validation & verification': '验证 校验 核对'
  };
  const keywords = items.map(([id, label, , , skills, errors]) => [
    'q' + id, label, ...skills, ...errors, ...skills.map(tag => aliases[tag]),
    /bubble sort/i.test(label) ? '冒泡排序' : '',
    /linear search/i.test(label) ? '线性查找 线性搜索' : '',
    /binary search/i.test(label) ? '二分查找 二分搜索' : ''
  ].join(' ').toLowerCase());
  function render() {
    const term = search.value.normalize('NFKC').trim().toLowerCase();
    const number = /^(?:pmt\s*7\s*[-·:]?\s*)?(?:q(?:uestion)?\s*|第\s*)?(\d+)\s*题?$/.exec(term);
    const words = term.split(/\s+/);
    const rows = items.filter(([id, , , , skills, errors], i) =>
      (!skill.value || skills.includes(skill.value)) &&
      (!error.value || errors.includes(error.value)) &&
      (number ? id === Number(number[1]) : words.every(word => keywords[i].includes(word))));
    const list = find('qp-list');
    list.replaceChildren();
    for (const [id, label, question, answer, skills, , questionEnd, answerEnd] of rows.slice(offset, offset + size)) {
      const row = document.createElement('li');
      const item = document.createElement('span');
      item.textContent = 'Q' + id + ' · ' + label;
      if (id === 7) item.textContent += ' (a–c)';
      const tags = document.createElement('small');
      tags.textContent = skills.join(' · ');
      if (skills.length) item.append(document.createElement('br'), tags);
      const pair = document.createElement('span');
      pair.className = 'downloads';
      for (const [kind, page, end, title] of [['questions', question, questionEnd, 'Question'], ['answers', answer, answerEnd, 'Mark scheme']]) {
        const link = document.createElement('a');
        link.href = '../resources/chapters/07/pmt-7-' + kind + '.pdf#page=' + page;
        const range = page === end ? 'p. ' + page : 'pp. ' + page + '–' + end;
        link.textContent = title + ' ' + range;
        if (id === 122 && kind === 'answers') {
          link.href = '../resources/past-papers/0478_w24_ms_21.pdf#page=5';
          link.textContent = 'Original MS · Q6 pp. 5–6 (PMT key mismatch)';
        }
        link.setAttribute('aria-label', 'Q' + id + ' ' + link.textContent);
        link.target = '_blank';
        link.rel = 'noopener';
        pair.append(link);
      }
      row.append(item, pair);
      list.append(row);
    }
    prior.disabled = offset === 0;
    next.disabled = offset + size >= rows.length;
    find('qp-count').textContent = rows.length ?
      (offset + 1) + '–' + Math.min(offset + size, rows.length) + ' of ' + rows.length :
      'No matches. Clear a filter or try another number.';
  }
  function refresh() { offset = 0; render(); }
  skill.addEventListener('change', refresh);
  error.addEventListener('change', refresh);
  search.addEventListener('input', refresh);
  find('qp-clear').addEventListener('click', () => {
    search.value = skill.value = error.value = '';
    refresh();
  });
  prior.addEventListener('click', () => { offset -= size; render(); });
  next.addEventListener('click', () => { offset += size; render(); });
  render();
})();
