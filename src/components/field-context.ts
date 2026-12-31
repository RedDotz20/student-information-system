import { createContext, useContext } from "react";

type FieldControlProps = {
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
  "aria-required"?: true;
};

export const FieldControlContext = createContext<FieldControlProps>({});

/** Attributes that tie a control to the label, hint and error of the `FormField` around it. */
export const useFieldControl = () => useContext(FieldControlContext);
