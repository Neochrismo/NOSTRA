import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeRegistrationPhone,
  registrationErrors,
} from "../src/lib/registration.js";

const valid = {
  firstName: "Synthetic",
  lastName: "Person",
  accountType: "BUYER",
  email: "synthetic@example.invalid",
  phone: "",
  password: "synthetic-long-password",
  confirmPassword: "synthetic-long-password",
  termsAgreed: true,
};
test("phone formatting is normalized without guessing a country and a correction clears validation", () => {
  assert.equal(
    normalizeRegistrationPhone(" +234 (801) 234-5678 "),
    "+2348012345678",
  );
  assert.equal(
    normalizeRegistrationPhone("00234 801 234 5678"),
    "+2348012345678",
  );
  assert(registrationErrors({ ...valid, phone: "08012345678" }).phone);
  assert.deepEqual(
    registrationErrors({ ...valid, phone: "+234 801-234-5678" }),
    {},
  );
  assert.deepEqual(registrationErrors(valid), {});
});
