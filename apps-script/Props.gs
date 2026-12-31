/**
 * The Script Properties. Google gives an account a limited number of reads a day, and a flood of junk messages may not
 * use them up. So nothing is read while the files load, and a run reads each property once, when it needs it first.
 */

/** What this run has read: { name: text }. Google loads the files anew for each run, so each one starts with none. */
var KNOWN_PROPS_ = {};

/** The text of a property, '' when it is missing. */
function prop_(name) {
  const known = KNOWN_PROPS_;
  if (own_(known, name) === undefined) known[name] = PropertiesService.getScriptProperties().getProperty(name) || '';
  return known[name];
}

/** As it is now. For what another run can have written since, such as while a window was open. */
function freshProp_(name) {
  delete KNOWN_PROPS_[name];
  return prop_(name);
}

/** Writes { name: text }. The run forgets the old text, also when the write fails: then nobody knows what is there. */
function setProps_(values) {
  Object.keys(values).forEach(function (name) {
    delete KNOWN_PROPS_[name];
  });
  PropertiesService.getScriptProperties().setProperties(values);
}
