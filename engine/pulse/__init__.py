"""Pulse: activity scoring and investment verdicts for the Startup Investment Intelligence System.

Reads the knowledge base (startups + the plan's fundamentals score) and dated activity
signals (job postings, posts, GitHub, product updates, website, news, funding), computes
the Pulse activity index and an Investability score, and writes a verdict with pros and
cons for every startup. Pure standard library.
"""
__version__ = "1.0.0"
