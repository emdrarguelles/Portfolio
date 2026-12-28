// The Register's pay area on smaller screens: when it folds by itself.
import { ok } from "@/tests/helpers/story";
import { payAreaOpenAfter } from "@/lib/pay-area";

const o = (lines: number, view = "order") => ({ lines, view });
// Rules
ok("folded stays folded", payAreaOpenAfter(false, o(2), o(3)) === false);
ok("open stays open when a line is added", payAreaOpenAfter(true, o(2), o(3)) === true);
ok("open stays open when a line is removed (not to 0)", payAreaOpenAfter(true, o(3), o(2)) === true);
ok("folds after sale/park/Close (lines → 0)", payAreaOpenAfter(true, o(3), o(0)) === false);
ok("empty order opened by hand stays open (Print)", payAreaOpenAfter(true, o(0), o(0)) === true);
ok("first line added to an open empty order: stays open", payAreaOpenAfter(true, o(0), o(1)) === true);
ok("folds when Saved Park opens", payAreaOpenAfter(true, o(2), o(2, "saved")) === false);
ok("folds for a receipt", payAreaOpenAfter(true, o(2), o(0, "slip")) === false);
ok("folds for customer search", payAreaOpenAfter(true, o(2), o(2, "customer")) === false);
ok("coming back to the order: still folded", payAreaOpenAfter(false, o(2, "saved"), o(2)) === false);
