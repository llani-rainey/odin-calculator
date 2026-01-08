const displayEl = document.querySelector("#display"); // needs to mathc up with our HTML when we do, i.e make our id = display
const keysEl = document.querySelector("[data-keys]");

const initialState = () => ({ // default state once cleared
    display: "0",
    first: null,            // number|null
    operator: null,         // "+", "-", "*", "/" | null
    overwriteOnNextDigit: false,   // True means the next digit should start a new number (overwrite the display), false means the next digit shoudl append to the current display
    justEvaluated: false,   // if last action was "=" then next digit starts fresh
});

let state = initialState(); //default / beginning state

function setState(nextState) {
    state = nextState;
    render(state);
}

function render(s) {
    //TODO: set display element text here
    if (displayEl) {
        displayEl.textContent = s.display;
    }
    console.log("Display:", s.display, "STATE:", s);
}


// math engine below

function add(a, b) { return a + b; }
function subtract(a, b) { return a - b; }
function multiply(a, b) { return a * b; }
function divide(a, b) { return b === 0 ? null : a / b; } // null signals error

function operate(op, a, b) {
    if (op === "+") return add(a, b);
    if (op === "-") return subtract(a, b);
    if (op === "*") return multiply(a, b);
    if (op === "/") return divide(a, b);
    return null;
}

// optional: keep display clean from float tails
function formatForDisplay(n) {
    // Avoid floating tails like 0.30000000000000004
    // Keep up to ~12 significant digits, then trim trailing zeros.
    const str = Number(n).toPrecision(12);
    return String(Number(str));
}

function handleDigit(s, digit) {
    const d = String(digit); // display is stored as a string because typing digits is naturally string concatenation


    //Case 1: We just hit equal
    if (s.justEvaluated) { // only instance we would start fresh rather than pulling in the current state because we've just pressed 'equals' so its like starting fresh in a lot of ways
        return { ...initialState(), display: d}; //spread operator copies all the properties into a new object, we then add/overwrite the display property in this new object
    }

    //Case 2: We just pressed an operator, so we're starting the second number
    if (s.overwriteOnNextDigit) {
        return {
            ...s,                    // copy all existing state fields into a NEW object
            display: d,              // overwrite the copied display with the new digit
            overwriteOnNextDigit: false     // we’re now typing the 2nd operand, so stop “overwrite mode”
        };
        // Note: order matters. {...s, display:d} keeps display=d.
        // If you did {display:d, ...s}, the spread would overwrite display back to s.display.
    }

    //Case 3: Default case, replace the default zero on screen shown , or append the digit to the end of the current number you're trying to write out

    return {
        ...s,
        display: s.display === "0" ? d : s.display + d 
        //ternary is saying, if the display is exactly "0", replace it with the digit "7" not "07", otherwise append ("12" + 7 becomes "127")
    };

}

function handleClear() {
    return initialState();
}

function handleOperator(s, op) {
    // const o = String(op), no need to do this since op is already a string in normal usage. btn.dataset.op , i.e dataset values are always strings

    //case 1: user changes mind on operator to be used
    // Example: 12 → + → -
    if (s.operator && s.overwriteOnNextDigit) {  
        return {...s, operator: op};
    }

    const current = Number(s.display);

    //while the user is typing digits, we keep the current entry as text in display (because typing is string-building). We only convert and store a number for math workflow when an oeprator is pressed  or when = is pressed. We could store a numeric value every digit press but its unncessary and creates extra sync bugs (as we'd be maintaining both a string and number version of the same input).

    //case 2: first operator selection, now we can store the number as a Number (not string)
    //Example: 12 → +
    /*
    What state looks like right before pressing the operator

After typing 12:
	•	display: "12"
	•	first: null
	•	operator: null
	•	overwriteOnNextDigit: false (normal typing mode). 
    User presses +.
    */

    if (s.first === null || s.operator === null) {
        return {...s, first: current, operator: op, overwriteOnNextDigit: true, justEvaluated: false };
    }

    //Case 3: Chaining (evaluate then set new operator, it has both operands)
    // you already have first + operator AND user typed second operand
    //Example: 12 → + →  7 → - (compute 12 + 7, then prepare to subtract next)

    /*State right before Case 3 runs:
    display: "7" (still showing the second operand they typed )
    first: 12 (stored when they pressed +)
    operator: "+" (stored when they pressed +)
    overwriteOnNextDigit: false (because they already started typing the second operand)
    justEvaluated: false

    State after Case 3 runs:
    display: 19 (result shown)
    first: 19 (carry result forward)
    operator: "-" (new operator chosen)
    overwriteOnNextDigit: TRUE (need to overwrite 19 on display to start next operand)
    justEvaluated: false
    */
    //we dont need a 'second' because the second number is stored in display at the time the operator is pressed. First oeprand is stored in s.first (number) when the oeprator is pressed. Second operand is whatever the user is currently typing, and lives in state.display (string), when we need it for math, you convert it Number(s.display)
    //Right before pressing "-" we can compute the "second number"
    const result = operate(s.operator, s.first, current);

    if (result === null) {
        return { ...initialState(), display: "gg noob!", justEvaluated: true };
    }

    return { ...s, 
        display: formatForDisplay(result), 
        first: result, 
        operator: op, 
        overwriteOnNextDigit: true, 
        justEvaluated: false 
    }; //technically didn't need to do justEvaluated false as it already is false but this is to make it explicit and prevent weird flows after an error/result.

}

function handleEquals(s) { // its always the same actoin unlike digit or operator which vary, and we hold all the required information to perform what we need to do using the current state

    //case 1: nothign to do if we dont have a pending operation
    //example: = →
    if (s.first === null || s.operator === null) return s;

    //case 2: presses equal right after operator ( i.e 12 + =) → do nothing
    if (s.overwriteOnNextDigit) return s;

   const second = Number(s.display);
   const result = operate(s.operator, s.first, second);

    if (result === null) {
        return { ...initialState(), display: "gg noob!", justEvaluated: true };
    }

    return {
        ...s,
        display: formatForDisplay(result),
        first: null,
        operator: null,
        overwriteOnNextDigit: false, //normal typing mode
        justEvaluated: true
    };
}

function handleDecimal(s) {
    if (s.justEvaluated) return { ...initialState(), display: "0." }; //Case 1: e.g 12 + 7, display shows 19, then user presses ., we want to start a new number, not append to 19, so reset to inital state, but set display to "0." so they can type say "0.5", 

    if (s.overwriteOnNextDigit) {
        return { ...s, display: "0.", overwriteOnNextDigit: false };
    }

    if (s.display.includes(".")) return s;

    return { ...s, display: s.display + "." };
}

function handleBackspace(s) {
    if (s.justEvaluated) {
        // allow editing the result (optional). Or: return initialState();
        return { ...s, justEvaluated: false };
    }

    if (s.overwriteOnNextDigit) return s; // nothing to delete yet

    if (s.display.length <= 1) return { ...s, display: "0" };

    const next = s.display.slice(0, -1);
    return { ...s, display: next === "" ? "0" : next };
}


// We use event delegation: one listener on the keys container handles all button clicks.
keysEl.addEventListener("click", (e) => {
    // Find the nearest <button> (handles clicks on nested elements like <span> inside a button using 'closest')
    const btn = e.target.closest("button");
    if (!btn) return; // Clicked empty space in the container

    // DISPATCH: decide what kind of button this is based on its data-* attributes.
    // Each handler returns a NEW state object; setState commits it + re-renders the UI.

    // Digit button: data-digit="7"
    if (btn.dataset.digit !== undefined) {
        setState(handleDigit(state, btn.dataset.digit)); // digit is a string from dataset
        return; // stop here so we don't also run operator/action checks
    }

    // Operator button: data-op="+" | "-" | "*" | "/"
    if (btn.dataset.op) {
        setState(handleOperator(state, btn.dataset.op));
        return;
    }

    if (btn.dataset.action === "decimal") {
        setState(handleDecimal(state));
        return;
    }

    if (btn.dataset.action === "backspace") {
        setState(handleBackspace(state));
        return;
    }

    // Clear button: data-action="clear"
    if (btn.dataset.action === "clear") {
        setState(handleClear()); // no extra value needed; always resets
        return;
    }

    // Equals button: data-action="equals"
    if (btn.dataset.action === "equals") {
        setState(handleEquals(state)); // uses first/operator/display already stored in state
        return;
    }
});

document.addEventListener("keydown", (e) => {
    const k = e.key;

    if (k >= "0" && k <= "9") return setState(handleDigit(state, k));
    if (k === ".") return setState(handleDecimal(state));
    if (k === "Backspace") return setState(handleBackspace(state));
    if (k === "Escape") return setState(handleClear());

    if (k === "+" || k === "-" || k === "*" || k === "/") {
        return setState(handleOperator(state, k));
    }

    if (k === "Enter" || k === "=") {
        e.preventDefault();
        return setState(handleEquals(state));
    }
});

render(state);