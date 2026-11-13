package com.example.gather.recommend.service;

public class TopsisCalculator {

    public static double[] closeness(double[][] matrix, double[] weights) {

        int m = matrix.length;
        int n = weights.length;
        double[][] v = new double[m][n];

        for(int j = 0; j < n; j++) {
            double sumSq = 0;
            for(int i = 0; i < m; i++) {
                sumSq += matrix[i][j] * matrix[i][j];
            }
            double norm = Math.sqrt(sumSq);
            for(int i = 0; i < m; i++) {
                double r = norm == 0 ? 0 : matrix[i][j] / norm;
                v[i][j] = r * weights[j];
            }
        }

        double[] best = new double[n];
        double[] worst = new double[n];

        for(int j = 0; j < n; j++) {
            best[j] = Double.MAX_VALUE;
            worst[j] = -Double.MAX_VALUE;
            for(int i = 0; i < m; i++) {
                best[j] = Math.min(best[j], v[i][j]);
                worst[j] = Math.max(worst[j], v[i][j]);
            }
        }

        double[] c = new double[m];

        for(int i = 0; i < m; i++) {

            double dPlus = 0;
            double dMinus = 0;

            for(int j = 0; j < n; j++) {
                dPlus += Math.pow(v[i][j] - best[j], 2);
                dMinus += Math.pow(v[i][j] - worst[j], 2);
            }
            dPlus = Math.sqrt(dPlus);
            dMinus = Math.sqrt(dMinus);
            double sum = dPlus + dMinus;
            c[i] = sum == 0 ? 0.5 : dMinus / sum;
        }
        return c;
    }
}
