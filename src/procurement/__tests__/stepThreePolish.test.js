import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import TenderForm from "../ProcurementWorkflow/TenderForm";
import { documentsAsked, fromSignUp } from "../data/profileSteps";
import { TENDER_DOCUMENTS } from "../../opportunities/corporateTenders";
import { matchScore, monthsOf, profileFacts } from "../../opportunities/engine";
jest.mock("../../firebaseConfig", () => ({ db: {}, auth: {} }));

test("a new tender starts with the documents the profile asks for", () => {
  const asked = documentsAsked({ requirements: { mandatoryCIPC: true, mandatoryTax: false, mandatoryCOIDA: true } });
  expect(asked).toEqual(["Company Registration Certificate", "COIDA Letter of Good Standing"]);
  asked.forEach((d) => expect(TENDER_DOCUMENTS).toContain(d));
  expect(documentsAsked({})).toEqual([]); // nothing saved, nothing assumed

  // The profile arrives after the form opened
  const onSave = jest.fn(() => Promise.resolve(true));
  const { rerender } = render(<TenderForm shared onSave={onSave} askedDocuments={[]} />);
  rerender(<TenderForm shared onSave={onSave} askedDocuments={asked} />);
  expect(screen.getByLabelText("COIDA Letter of Good Standing").checked).toBe(true);
  fireEvent.click(screen.getByLabelText("COIDA Letter of Good Standing"));
  fireEvent.change(screen.getByLabelText("Tender name *"), { target: { value: "Test" } });
  fireEvent.click(screen.getByText("Save as draft"));
  expect(onSave.mock.calls[0][0].documents).toEqual(["Company Registration Certificate"]);
});

test("a saved tender keeps its own documents, none included", () => {
  render(<TenderForm shared tender={{ tenderName: "A", documents: [] }} askedDocuments={["Tax Clearance Certificate"]} />);
  expect(screen.getByLabelText("Tax Clearance Certificate").checked).toBe(false);
});

test("sign-up details fill only blank contact answers", () => {
  const account = { username: "Nomsa Dlamini", email: "nomsa@example.com" };
  expect(fromSignUp({}, account)).toEqual({ "organisation.primaryContact.name": "Nomsa Dlamini", "organisation.primaryContact.email": "nomsa@example.com" });
  expect(fromSignUp({ organisation: { primaryContact: { name: "Thabo", email: "" } } }, account)).toEqual({ "organisation.primaryContact.email": "nomsa@example.com" });
  expect(fromSignUp({}, null)).toEqual({});
});

test("a tender's size uses the length it gives", () => {
  expect(monthsOf({ title: "PPE supply, 6 months" })).toBe(6);
  expect(monthsOf({ title: "2-year security contract" })).toBe(24);
  expect(monthsOf({ title: "PPE", description_short: "Three-year framework for PPE." })).toBe(36);
  expect(monthsOf({ title: "Belts", description_short: "Three-year services contract for splicing." })).toBe(36);
  expect(monthsOf({ title: "Drill rods", description_short: "Supply for 6 months." })).toBe(6);
  expect(monthsOf({ title: "ICT refresh", description_short: "Suppliers with two years of experience." })).toBe(null);
  const facts = profileFacts({ financialOverview: { annualRevenue: "2000000" } });
  const size = (o) => matchScore({ type: "tender", estimated_value_max: 1500000, ...o }, facts, () => "missing").reasons.map((r) => r[1]).find((t) => /your size|turnover\b/.test(t));
  expect(size({ title: "PPE, 6 months" })).toMatch(/^Up to R1\.5m over 6 months/);
  expect(size({ title: "PPE, 24 months" })).toMatch(/a year over 24 months/);
  expect(size({ title: "PPE" })).toMatch(/if it runs three years/);
});
