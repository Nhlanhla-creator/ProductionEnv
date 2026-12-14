import React, { createContext, useContext } from "react";
import { useInvestorPortfolioData } from "../hooks/useInvestorPortfolioData";

const InvestorPortfolioContext = createContext(null);

export const InvestorPortfolioProvider = ({ children }) => {
  const portfolio = useInvestorPortfolioData();
  return (
    <InvestorPortfolioContext.Provider value={portfolio}>
      {children}
    </InvestorPortfolioContext.Provider>
  );
};

export const useInvestorPortfolio = () => {
  const ctx = useContext(InvestorPortfolioContext);
  if (!ctx) {
    throw new Error(
      "useInvestorPortfolio must be used within an InvestorPortfolioProvider"
    );
  }
  return ctx;
};
